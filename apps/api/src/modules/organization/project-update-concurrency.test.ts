import { describe, expect, it } from "bun:test";
import { ERROR_CODES, type ProjectDto } from "@fasticket/shared";
import type { Actor } from "../../shared/auth";
import type { DbExecutor } from "../../shared/db/client";
import { DomainError } from "../../shared/errors";
import {
  drizzleProjectsRepository,
  type ProjectsRepository,
  type ProjectUpdateValues,
} from "./projects-repository";
import { createProjectsService } from "./projects-service";

const ADMIN_ID = "11111111-1111-4111-8111-111111111111";
const PROJECT_ID = "55555555-5555-4555-8555-555555555555";

const adminActor: Actor = {
  userId: ADMIN_ID,
  roleId: "00000000-0000-4000-8000-000000000001",
  roleName: "Admin",
  divisionId: "33333333-3333-4333-8333-333333333331",
  permissions: new Set(["project.update"]),
};

const reqMeta = { requestId: "req-proj-race", ipAddress: "127.0.0.1", userAgent: "bun-test" };

function createProjectLockHarness() {
  const row: ProjectDto = {
    id: PROJECT_ID,
    name: "Sistem X",
    startDate: "2026-01-01",
    endDate: "2026-12-31",
    createdAt: new Date().toISOString(),
    updatedAt: new Date().toISOString(),
  };

  let lockChain = Promise.resolve();
  const withRowLock = async <T>(fn: () => Promise<T>): Promise<T> => {
    const previous = lockChain;
    let release = () => {};
    lockChain = new Promise<void>((resolve) => {
      release = resolve;
    });
    await previous;
    try {
      return await fn();
    } finally {
      release();
    }
  };

  const repository = {
    runInTransaction: <T>(fn: (tx: DbExecutor) => Promise<T>) =>
      withRowLock(() => fn({} as DbExecutor)),
    async lockActiveProjectForUpdate(id: string) {
      return id === PROJECT_ID ? { ...row } : null;
    },
    async updateProject(id: string, values: ProjectUpdateValues) {
      if (id !== PROJECT_ID) return null;
      if (values.name !== undefined) row.name = values.name;
      if (values.startDate !== undefined) row.startDate = values.startDate;
      if (values.endDate !== undefined) row.endDate = values.endDate;
      row.updatedAt = values.updatedAt.toISOString();
      return { ...row };
    },
  } as unknown as ProjectsRepository;

  const service = createProjectsService({
    repository,
    hasActiveTicketsForProject: async () => false,
    recordAudit: async () => {},
  });

  return { service, row };
}

describe("Project partial date update concurrency safety (AC-04.11)", () => {
  it("serializes conflicting startDate and endDate PATCHes so persisted endDate stays after startDate (AC-04.11)", async () => {
    const { service, row } = createProjectLockHarness();

    const [first, second] = await Promise.allSettled([
      service.updateProject(adminActor, PROJECT_ID, { startDate: "2026-11-01" }, reqMeta),
      service.updateProject(adminActor, PROJECT_ID, { endDate: "2026-02-01" }, reqMeta),
    ]);

    expect(first.status).toBe("fulfilled");
    expect(second.status).toBe("rejected");
    if (second.status === "rejected") {
      expect(second.reason).toBeInstanceOf(DomainError);
      expect((second.reason as DomainError).code).toBe(ERROR_CODES.VALIDATION_ERROR);
    }
    expect(row.startDate).toBe("2026-11-01");
    expect(row.endDate).toBe("2026-12-31");
  });

  it("uses FOR UPDATE when locking the active project row for update", async () => {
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

    await drizzleProjectsRepository.lockActiveProjectForUpdate(PROJECT_ID, spyExecutor);
    expect(lockModes).toEqual(["update"]);
  });
});
