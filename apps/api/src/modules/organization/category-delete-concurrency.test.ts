import { describe, expect, it } from "bun:test";
import { ERROR_CODES } from "@fasticket/shared";
import type { Actor } from "../../shared/auth";
import type { DbExecutor } from "../../shared/db/client";
import { DomainError } from "../../shared/errors";
import {
  type CategoriesRepository,
  drizzleCategoriesRepository,
  selectActiveCategoryById,
} from "./categories-repository";
import { createCategoriesService } from "./categories-service";

const ADMIN_ID = "11111111-1111-4111-8111-111111111111";
const CATEGORY_ID = "44444444-4444-4444-8444-444444444444";

const adminActor: Actor = {
  userId: ADMIN_ID,
  roleId: "00000000-0000-4000-8000-000000000001",
  roleName: "Admin",
  divisionId: "33333333-3333-4333-8333-333333333331",
  permissions: new Set(["category.delete"]),
};

const reqMeta = { requestId: "req-cat-race", ipAddress: "127.0.0.1", userAgent: "bun-test" };

function createCategoryLockHarness() {
  const category = { id: CATEGORY_ID, name: "Email Setup", deletedAt: null as Date | null };
  const activeTickets: Array<{ id: string; categoryId: string }> = [];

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
    async lockActiveCategoryForDelete(id: string) {
      if (id !== CATEGORY_ID || category.deletedAt !== null) return null;
      return { id: category.id, name: category.name };
    },
    async softDeleteCategory(id: string, deletedAt: Date) {
      if (id === CATEGORY_ID && category.deletedAt === null) {
        category.deletedAt = deletedAt;
      }
    },
  } as unknown as CategoriesRepository;

  const service = createCategoriesService({
    repository,
    hasActiveTicketsForCategory: async (catId) =>
      activeTickets.some((ticket) => ticket.categoryId === catId),
    recordAudit: async () => {},
  });

  const simulateTicketCreate = () =>
    withRowLock(async () => {
      if (category.deletedAt !== null) {
        throw new DomainError(ERROR_CODES.VALIDATION_ERROR, 422, "Kategori tidak ditemukan.");
      }
      activeTickets.push({ id: "tkt-1", categoryId: CATEGORY_ID });
    });

  return { service, category, activeTickets, simulateTicketCreate };
}

describe("Category deletion vs ticket creation concurrency safety (AC-05.10)", () => {
  it("rejects ticket creation when deleteCategory archives the category first (AC-05.10)", async () => {
    const { service, category, activeTickets, simulateTicketCreate } = createCategoryLockHarness();

    const [deleteRes, createRes] = await Promise.allSettled([
      service.deleteCategory(adminActor, CATEGORY_ID, reqMeta),
      simulateTicketCreate(),
    ]);

    expect(deleteRes.status).toBe("fulfilled");
    expect(createRes.status).toBe("rejected");
    if (createRes.status === "rejected") {
      expect(createRes.reason).toBeInstanceOf(DomainError);
      expect((createRes.reason as DomainError).code).toBe(ERROR_CODES.VALIDATION_ERROR);
    }
    expect(category.deletedAt).not.toBeNull();
    expect(activeTickets).toHaveLength(0);
  });

  it("rejects deleteCategory with CATEGORY_HAS_ACTIVE_TICKETS when ticket creation commits first (AC-05.10)", async () => {
    const { service, category, activeTickets, simulateTicketCreate } = createCategoryLockHarness();

    const [createRes, deleteRes] = await Promise.allSettled([
      simulateTicketCreate(),
      service.deleteCategory(adminActor, CATEGORY_ID, reqMeta),
    ]);

    expect(createRes.status).toBe("fulfilled");
    expect(deleteRes.status).toBe("rejected");
    if (deleteRes.status === "rejected") {
      expect(deleteRes.reason).toBeInstanceOf(DomainError);
      expect((deleteRes.reason as DomainError).code).toBe(ERROR_CODES.CATEGORY_HAS_ACTIVE_TICKETS);
    }
    expect(category.deletedAt).toBeNull();
    expect(activeTickets).toHaveLength(1);
  });

  it("uses FOR UPDATE on category deletion lock and FOR SHARE on active category lookup", async () => {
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

    await drizzleCategoriesRepository.lockActiveCategoryForDelete(CATEGORY_ID, spyExecutor);
    await selectActiveCategoryById(CATEGORY_ID, spyExecutor);

    expect(lockModes).toEqual(["update", "share"]);
  });
});
