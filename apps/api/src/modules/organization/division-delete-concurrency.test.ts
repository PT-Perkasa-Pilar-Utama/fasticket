import { describe, expect, it } from "bun:test";
import { ERROR_CODES, type UserDto } from "@fasticket/shared";
import type { Actor } from "../../shared/auth";
import type { DbExecutor } from "../../shared/db/client";
import { DomainError } from "../../shared/errors";
import type { UserInsertInput, UsersRepository } from "../users/repository";
import { createUsersService } from "../users/service";
import {
  type DivisionsRepository,
  drizzleDivisionsRepository,
  selectActiveDivisionById,
} from "./divisions-repository";
import { createDivisionsService } from "./divisions-service";

const ADMIN_ID = "11111111-1111-4111-8111-111111111111";
const USER_ID = "22222222-2222-4222-8222-222222222222";
const BASE_DIV_ID = "33333333-3333-4333-8333-333333333331";
const TARGET_DIV_ID = "33333333-3333-4333-8333-333333333332";
const ROLE_USER_ID = "44444444-4444-4444-8444-444444444444";

const adminActor: Actor = {
  userId: ADMIN_ID,
  roleId: "00000000-0000-4000-8000-000000000001",
  roleName: "Admin",
  divisionId: BASE_DIV_ID,
  permissions: new Set(["user.create", "user.update", "division.delete"]),
};

const reqMeta = { requestId: "req-div-race", ipAddress: "127.0.0.1", userAgent: "bun-test" };

function createDivisionRowLockHarness(options?: { onUserTxEntered?: () => void }) {
  const divisionsState = new Map([
    [BASE_DIV_ID, { id: BASE_DIV_ID, name: "HR", deletedAt: null as Date | null }],
    [TARGET_DIV_ID, { id: TARGET_DIV_ID, name: "QA", deletedAt: null as Date | null }],
  ]);
  const usersState = new Map([
    [
      USER_ID,
      {
        id: USER_ID,
        username: "andi",
        name: "Andi",
        email: "andi@example.com",
        divisionId: BASE_DIV_ID,
        roleId: ROLE_USER_ID,
        isActive: true,
        deletedAt: null as Date | null,
      },
    ],
  ]);

  let lockChain = Promise.resolve();
  const withRowLock = async <T>(fn: () => Promise<T>): Promise<T> => {
    const previous = lockChain;
    let releaseLock = () => {};
    lockChain = new Promise<void>((resolve) => {
      releaseLock = resolve;
    });
    await previous;
    try {
      return await fn();
    } finally {
      releaseLock();
    }
  };

  const toUserDto = (id: string): UserDto | null => {
    const user = usersState.get(id);
    if (!user || user.deletedAt !== null) return null;
    const division = divisionsState.get(user.divisionId);
    return {
      id: user.id,
      username: user.username,
      name: user.name,
      email: user.email,
      division: { id: user.divisionId, name: division?.name ?? "Unknown" },
      role: { id: ROLE_USER_ID, name: "User" },
      isActive: user.isActive,
      createdAt: new Date().toISOString(),
      updatedAt: new Date().toISOString(),
    };
  };

  const divisionsRepo = {
    runInTransaction: <T>(fn: (tx: DbExecutor) => Promise<T>) =>
      withRowLock(() => fn({} as DbExecutor)),
    async lockActiveDivisionForDelete(id: string) {
      const div = divisionsState.get(id);
      if (!div || div.deletedAt !== null) return null;
      return { id: div.id, name: div.name };
    },
    async softDeleteDivision(id: string, deletedAt: Date) {
      const div = divisionsState.get(id);
      if (div && div.deletedAt === null) {
        div.deletedAt = deletedAt;
      }
    },
  } as unknown as DivisionsRepository;

  const usersRepo = {
    runInTransaction: <T>(fn: (tx: DbExecutor) => Promise<T>) =>
      withRowLock(async () => {
        options?.onUserTxEntered?.();
        return fn({} as DbExecutor);
      }),
    async findUserById(id: string) {
      return toUserDto(id);
    },
    async existsActiveUsername() {
      return false;
    },
    async existsActiveEmail() {
      return false;
    },
    async findActiveRoleById(id: string) {
      return id === ROLE_USER_ID ? { id: ROLE_USER_ID, name: "User" } : null;
    },
    async findActiveRoleByName() {
      return { id: ROLE_USER_ID, name: "User" };
    },
    async insertUser(input: UserInsertInput) {
      const id = "22222222-2222-4222-8222-222222222299";
      usersState.set(id, {
        id,
        username: input.username,
        name: input.name,
        email: input.email,
        divisionId: input.divisionId,
        roleId: input.roleId,
        isActive: true,
        deletedAt: null,
      });
      return id;
    },
    async updateUser(id: string, values: { divisionId?: string }) {
      const user = usersState.get(id);
      if (user && values.divisionId) {
        user.divisionId = values.divisionId;
      }
    },
  } as unknown as UsersRepository;

  const divisionsService = createDivisionsService({
    repository: divisionsRepo,
    hasActiveUsersInDivision: async (divisionId) =>
      [...usersState.values()].some(
        (user) => user.deletedAt === null && user.divisionId === divisionId,
      ),
    recordAudit: async () => {},
  });

  const usersService = createUsersService({
    repository: usersRepo,
    findActiveDivisionById: async (id) => {
      const div = divisionsState.get(id);
      return div && div.deletedAt === null ? { id: div.id, name: div.name } : null;
    },
    hasTicketsForUser: async () => false,
    revokeAllSessions: async () => {},
    recordAudit: async () => {},
    hashPassword: async (pw) => pw,
  });

  const hasActiveUserOnArchivedDivision = () =>
    [...usersState.values()].some((user) => {
      if (user.deletedAt !== null) return false;
      const div = divisionsState.get(user.divisionId);
      return div?.deletedAt !== null;
    });

  return {
    divisionsService,
    usersService,
    divisionsState,
    usersState,
    hasActiveUserOnArchivedDivision,
  };
}

describe("Division deletion vs user division assignment concurrency safety (AC-03.10)", () => {
  it("prevents updateUser from committing when deleteDivision archives the division first", async () => {
    const {
      divisionsService,
      usersService,
      divisionsState,
      usersState,
      hasActiveUserOnArchivedDivision,
    } = createDivisionRowLockHarness();

    const [deleteResult, assignResult] = await Promise.allSettled([
      divisionsService.deleteDivision(adminActor, TARGET_DIV_ID, reqMeta),
      usersService.updateUser(adminActor, USER_ID, { divisionId: TARGET_DIV_ID }, reqMeta),
    ]);

    expect(deleteResult.status).toBe("fulfilled");
    expect(assignResult.status).toBe("rejected");
    if (assignResult.status === "rejected") {
      expect(assignResult.reason).toBeInstanceOf(DomainError);
      expect((assignResult.reason as DomainError).code).toBe(ERROR_CODES.VALIDATION_ERROR);
    }
    expect(divisionsState.get(TARGET_DIV_ID)?.deletedAt).not.toBeNull();
    expect(usersState.get(USER_ID)?.divisionId).toBe(BASE_DIV_ID);
    expect(hasActiveUserOnArchivedDivision()).toBe(false);
  });

  it("prevents deleteDivision from archiving when createUser commits a user in that division first", async () => {
    let deletePromise: Promise<void> | undefined;
    const harness = createDivisionRowLockHarness({
      onUserTxEntered: () => {
        deletePromise = harness.divisionsService.deleteDivision(adminActor, TARGET_DIV_ID, reqMeta);
      },
    });
    const { usersService, divisionsState, hasActiveUserOnArchivedDivision } = harness;

    const createPromise = usersService.createUser(
      adminActor,
      {
        username: "budi.qa",
        name: "Budi QA",
        email: "budi.qa@example.com",
        password: "Password123!",
        divisionId: TARGET_DIV_ID,
        roleId: ROLE_USER_ID,
      },
      reqMeta,
    );
    const [createResult] = await Promise.allSettled([createPromise]);
    expect(deletePromise).toBeDefined();
    const [deleteResult] = await Promise.allSettled([deletePromise]);

    expect(createResult.status).toBe("fulfilled");
    expect(deleteResult.status).toBe("rejected");
    if (deleteResult.status === "rejected") {
      expect(deleteResult.reason).toBeInstanceOf(DomainError);
      expect((deleteResult.reason as DomainError).code).toBe(ERROR_CODES.DIVISION_IN_USE);
    }
    expect(divisionsState.get(TARGET_DIV_ID)?.deletedAt).toBeNull();
    expect(hasActiveUserOnArchivedDivision()).toBe(false);
  });

  it("uses FOR UPDATE on division deletion lock and FOR SHARE on division lookup", async () => {
    const lockModes: string[] = [];
    const spyExecutor = {
      select() {
        return {
          from() {
            return {
              where() {
                return {
                  for(mode: string) {
                    lockModes.push(mode);
                    return {
                      async limit() {
                        return [];
                      },
                    };
                  },
                };
              },
            };
          },
        };
      },
    } as unknown as DbExecutor;

    await drizzleDivisionsRepository.lockActiveDivisionForDelete(TARGET_DIV_ID, spyExecutor);
    await selectActiveDivisionById(TARGET_DIV_ID, spyExecutor);

    expect(lockModes).toEqual(["update", "share"]);
  });
});
