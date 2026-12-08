import { describe, expect, it } from "bun:test";
import { ERROR_CODES, type UserDto } from "@fasticket/shared";
import type { Actor } from "../../shared/auth";
import type { DbExecutor } from "../../shared/db/client";
import { DomainError } from "../../shared/errors";
import { drizzleUsersRepository, type UsersRepository } from "./repository";
import { drizzleRolesRepository, type RolesRepository } from "./roles-repository";
import { createRolesService } from "./roles-service";
import { createUsersService } from "./service";

const ADMIN_ID = "11111111-1111-4111-8111-111111111111";
const USER_ID = "22222222-2222-4222-8222-222222222222";
const DIV_ID = "33333333-3333-4333-8333-333333333333";
const BASE_ROLE_ID = "44444444-4444-4444-8444-444444444444";
const CUSTOM_ROLE_ID = "55555555-5555-4555-8555-555555555555";

const adminActor: Actor = {
  userId: ADMIN_ID,
  roleId: "00000000-0000-4000-8000-000000000001",
  roleName: "Admin",
  divisionId: DIV_ID,
  permissions: new Set(["user.update", "role.delete"]),
};

const reqMeta = { requestId: "req-race", ipAddress: "127.0.0.1", userAgent: "bun-test" };

function createRoleRowLockHarness(options?: { onAssignTxEntered?: () => void }) {
  const rolesState = new Map([
    [
      BASE_ROLE_ID,
      { id: BASE_ROLE_ID, name: "User", isSystem: true, deletedAt: null as Date | null },
    ],
    [
      CUSTOM_ROLE_ID,
      { id: CUSTOM_ROLE_ID, name: "Auditor", isSystem: false, deletedAt: null as Date | null },
    ],
  ]);
  const usersState = new Map([
    [
      USER_ID,
      {
        id: USER_ID,
        username: "andi",
        name: "Andi",
        email: "andi@example.com",
        divisionId: DIV_ID,
        roleId: BASE_ROLE_ID,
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
    const role = rolesState.get(user.roleId);
    return {
      id: user.id,
      username: user.username,
      name: user.name,
      email: user.email,
      division: { id: DIV_ID, name: "HR" },
      role: { id: user.roleId, name: role?.name ?? "Unknown" },
      isActive: user.isActive,
      createdAt: new Date().toISOString(),
      updatedAt: new Date().toISOString(),
    };
  };

  const rolesRepo = {
    runInTransaction: <T>(fn: (tx: DbExecutor) => Promise<T>) =>
      withRowLock(() => fn({} as DbExecutor)),
    async lockActiveRoleForDelete(id: string) {
      const role = rolesState.get(id);
      if (!role || role.deletedAt !== null) return null;
      return { id: role.id, name: role.name, isSystem: role.isSystem };
    },
    async countActiveUsersByRoleId(roleId: string) {
      return [...usersState.values()].filter((u) => u.deletedAt === null && u.roleId === roleId)
        .length;
    },
    async softDeleteRole(id: string, deletedAt: Date) {
      const role = rolesState.get(id);
      if (role && role.deletedAt === null) {
        role.deletedAt = deletedAt;
      }
    },
  } as unknown as RolesRepository;

  const usersRepo = {
    runInTransaction: <T>(fn: (tx: DbExecutor) => Promise<T>) =>
      withRowLock(async () => {
        options?.onAssignTxEntered?.();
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
      const role = rolesState.get(id);
      if (!role || role.deletedAt !== null) return null;
      return { id: role.id, name: role.name };
    },
    async updateUser(id: string, values: { roleId?: string }) {
      const user = usersState.get(id);
      if (user && values.roleId) {
        user.roleId = values.roleId;
      }
    },
  } as unknown as UsersRepository;

  const rolesService = createRolesService({
    repository: rolesRepo,
    revokeSessionsForUsers: async () => {},
    recordAudit: async () => {},
    emitPermissionsChanged: async () => {},
  });

  const usersService = createUsersService({
    repository: usersRepo,
    findActiveDivisionById: async () => ({ id: DIV_ID, name: "HR" }),
    hasTicketsForUser: async () => false,
    revokeAllSessions: async () => {},
    recordAudit: async () => {},
    hashPassword: async (pw) => pw,
  });

  const hasActiveUserOnArchivedRole = () =>
    [...usersState.values()].some((user) => {
      if (user.deletedAt !== null) return false;
      const role = rolesState.get(user.roleId);
      return role?.deletedAt !== null;
    });

  return { rolesService, usersService, rolesState, usersState, hasActiveUserOnArchivedRole };
}

describe("Role deletion vs user role assignment concurrency safety (AC-02.09, AC-02.10)", () => {
  it("prevents updateUser from committing when deleteRole archives the role first", async () => {
    const { rolesService, usersService, rolesState, usersState, hasActiveUserOnArchivedRole } =
      createRoleRowLockHarness();

    const [deleteResult, assignResult] = await Promise.allSettled([
      rolesService.deleteRole(adminActor, CUSTOM_ROLE_ID, reqMeta),
      usersService.updateUser(adminActor, USER_ID, { roleId: CUSTOM_ROLE_ID }, reqMeta),
    ]);

    expect(deleteResult.status).toBe("fulfilled");
    expect(assignResult.status).toBe("rejected");
    if (assignResult.status === "rejected") {
      expect(assignResult.reason).toBeInstanceOf(DomainError);
      expect((assignResult.reason as DomainError).code).toBe(ERROR_CODES.VALIDATION_ERROR);
    }
    expect(rolesState.get(CUSTOM_ROLE_ID)?.deletedAt).not.toBeNull();
    expect(usersState.get(USER_ID)?.roleId).toBe(BASE_ROLE_ID);
    expect(hasActiveUserOnArchivedRole()).toBe(false);
  });

  it("prevents deleteRole from archiving when updateUser commits the role assignment first", async () => {
    let deletePromise: Promise<void> | undefined;
    const harness = createRoleRowLockHarness({
      onAssignTxEntered: () => {
        deletePromise = harness.rolesService.deleteRole(adminActor, CUSTOM_ROLE_ID, reqMeta);
      },
    });
    const { usersService, rolesState, usersState, hasActiveUserOnArchivedRole } = harness;

    const assignPromise = usersService.updateUser(
      adminActor,
      USER_ID,
      { roleId: CUSTOM_ROLE_ID },
      reqMeta,
    );
    const [assignResult] = await Promise.allSettled([assignPromise]);
    expect(deletePromise).toBeDefined();
    const [deleteResult] = await Promise.allSettled([deletePromise]);

    expect(assignResult.status).toBe("fulfilled");
    expect(deleteResult.status).toBe("rejected");
    if (deleteResult.status === "rejected") {
      expect(deleteResult.reason).toBeInstanceOf(DomainError);
      expect((deleteResult.reason as DomainError).code).toBe(ERROR_CODES.ROLE_IN_USE);
    }
    expect(rolesState.get(CUSTOM_ROLE_ID)?.deletedAt).toBeNull();
    expect(usersState.get(USER_ID)?.roleId).toBe(CUSTOM_ROLE_ID);
    expect(hasActiveUserOnArchivedRole()).toBe(false);
  });

  it("uses FOR UPDATE on role deletion lock and FOR SHARE on user role lookup", async () => {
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

    await drizzleRolesRepository.lockActiveRoleForDelete(CUSTOM_ROLE_ID, spyExecutor);
    await drizzleUsersRepository.findActiveRoleById(CUSTOM_ROLE_ID, spyExecutor);

    expect(lockModes).toEqual(["update", "share"]);
  });
});
