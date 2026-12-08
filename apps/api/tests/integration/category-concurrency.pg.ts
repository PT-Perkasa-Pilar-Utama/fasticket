import { afterAll, describe, expect, it } from "bun:test";
import { ERROR_CODES } from "@fasticket/shared";
import { and, eq, inArray, isNotNull, isNull, ne } from "drizzle-orm";
import { drizzleCategoriesRepository } from "../../src/modules/organization/categories-repository";
import { categoriesService } from "../../src/modules/organization/categories-service";
import { findActiveCategoryById } from "../../src/modules/organization/service";
import type { Actor } from "../../src/shared/auth";
import { db } from "../../src/shared/db/client";
import { auditLogs, categories, divisions, tickets, users } from "../../src/shared/db/schema";
import { DomainError } from "../../src/shared/errors";

const TEST_USER_AGENT = "pg-category-concurrency-integration";
const createdCategoryIds: string[] = [];
const createdTicketIds: string[] = [];

function waitMs(ms: number): Promise<void> {
  return new Promise((resolve) => setTimeout(resolve, ms));
}

async function loadSeedContext(): Promise<{
  actor: Actor;
  divisionId: string;
}> {
  const [adminRow] = await db.select().from(users).where(eq(users.username, "admin")).limit(1);
  const [divRow] = await db.select().from(divisions).where(isNull(divisions.deletedAt)).limit(1);
  if (!adminRow || !divRow) {
    throw new Error("Seed data required: run bun run db:migrate && bun run db:seed first.");
  }
  return {
    actor: {
      userId: adminRow.id,
      roleId: adminRow.roleId,
      roleName: "Admin",
      divisionId: adminRow.divisionId,
      permissions: new Set(["category.create", "category.delete"]),
    },
    divisionId: divRow.id,
  };
}

async function countActiveTicketsOnArchivedCategories(): Promise<number> {
  const rows = await db
    .select({ ticketId: tickets.id })
    .from(tickets)
    .innerJoin(categories, eq(tickets.categoryId, categories.id))
    .where(
      and(isNull(tickets.deletedAt), ne(tickets.status, "Done"), isNotNull(categories.deletedAt)),
    );
  return rows.length;
}

afterAll(async () => {
  if (createdTicketIds.length > 0) {
    await db.delete(tickets).where(inArray(tickets.id, createdTicketIds));
  }
  if (createdCategoryIds.length > 0) {
    await db.delete(categories).where(inArray(categories.id, createdCategoryIds));
  }
  await db.delete(auditLogs).where(eq(auditLogs.userAgent, TEST_USER_AGENT));
});

describe("PostgreSQL integration: category delete vs ticket creation concurrency (AC-05.10)", () => {
  it("blocks ticket category lookup on FOR SHARE until FOR UPDATE delete commits, then sees null (AC-05.10)", async () => {
    const { actor } = await loadSeedContext();
    const suffix = `${Date.now()}_a`;
    const meta = { requestId: `req-${suffix}`, ipAddress: "127.0.0.1", userAgent: TEST_USER_AGENT };

    const category = await categoriesService.createCategory(
      actor,
      { name: `PgCatRace_${suffix}` },
      meta,
    );
    createdCategoryIds.push(category.id);

    let signalLockHeld = () => {};
    const lockHeld = new Promise<void>((resolve) => {
      signalLockHeld = resolve;
    });
    let releaseDeleteTx = () => {};
    const deleteGate = new Promise<void>((resolve) => {
      releaseDeleteTx = resolve;
    });

    const deleteTxPromise = db.transaction(async (tx) => {
      const locked = await drizzleCategoriesRepository.lockActiveCategoryForDelete(category.id, tx);
      expect(locked?.id).toBe(category.id);
      signalLockHeld();
      await deleteGate;
      await drizzleCategoriesRepository.softDeleteCategory(category.id, new Date(), tx);
    });

    await lockHeld;

    let createSettled = false;
    const createTxPromise = db
      .transaction(async (tx) => {
        const activeCat = await findActiveCategoryById(category.id, tx);
        if (!activeCat) {
          throw new DomainError(ERROR_CODES.VALIDATION_ERROR, 422, "Kategori tidak ditemukan.");
        }
      })
      .finally(() => {
        createSettled = true;
      });

    await waitMs(150);
    expect(createSettled).toBe(false);

    releaseDeleteTx();
    await deleteTxPromise;

    let createError: unknown;
    try {
      await createTxPromise;
    } catch (error) {
      createError = error;
    }

    expect(createError).toBeInstanceOf(DomainError);
    expect((createError as DomainError).code).toBe(ERROR_CODES.VALIDATION_ERROR);
    expect(await countActiveTicketsOnArchivedCategories()).toBe(0);
  });

  it("blocks deleteCategory on FOR UPDATE until FOR SHARE ticket insert commits, then rejects with CATEGORY_HAS_ACTIVE_TICKETS (AC-05.10)", async () => {
    const { actor, divisionId } = await loadSeedContext();
    const suffix = `${Date.now()}_b`;
    const meta = { requestId: `req-${suffix}`, ipAddress: "127.0.0.1", userAgent: TEST_USER_AGENT };

    const category = await categoriesService.createCategory(
      actor,
      { name: `PgCatRace_${suffix}` },
      meta,
    );
    createdCategoryIds.push(category.id);

    let signalShareHeld = () => {};
    const shareHeld = new Promise<void>((resolve) => {
      signalShareHeld = resolve;
    });
    let releaseCreateTx = () => {};
    const createGate = new Promise<void>((resolve) => {
      releaseCreateTx = resolve;
    });

    const createTxPromise = db.transaction(async (tx) => {
      const activeCat = await findActiveCategoryById(category.id, tx);
      expect(activeCat?.id).toBe(category.id);
      signalShareHeld();
      await createGate;
      const [inserted] = await tx
        .insert(tickets)
        .values({
          ticketCode: `TKT-C-${String(Date.now()).slice(-8)}`,
          title: "PG Category Concurrency Ticket",
          description: "Verify FOR SHARE vs FOR UPDATE",
          categoryId: category.id,
          destinationDivisionId: divisionId,
          createdById: actor.userId,
        })
        .returning({ id: tickets.id });
      if (inserted) createdTicketIds.push(inserted.id);
    });

    await shareHeld;

    let deleteSettled = false;
    const deletePromise = categoriesService.deleteCategory(actor, category.id, meta).finally(() => {
      deleteSettled = true;
    });

    await waitMs(150);
    expect(deleteSettled).toBe(false);

    releaseCreateTx();
    await createTxPromise;

    let deleteError: unknown;
    try {
      await deletePromise;
    } catch (error) {
      deleteError = error;
    }

    expect(deleteError).toBeInstanceOf(DomainError);
    expect((deleteError as DomainError).code).toBe(ERROR_CODES.CATEGORY_HAS_ACTIVE_TICKETS);
    expect((deleteError as DomainError).status).toBe(409);

    const activeCatAfter = await drizzleCategoriesRepository.findCategoryById(category.id);
    expect(activeCatAfter).not.toBeNull();
    expect(await countActiveTicketsOnArchivedCategories()).toBe(0);
  });
});
