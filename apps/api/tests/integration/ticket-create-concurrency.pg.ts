import { afterAll, describe, expect, it } from "bun:test";
import { ERROR_CODES } from "@fasticket/shared";
import { and, eq, inArray, isNotNull, isNull, ne } from "drizzle-orm";
import { drizzleCategoriesRepository } from "../../src/modules/organization/categories-repository";
import { categoriesService } from "../../src/modules/organization/categories-service";
import { drizzleProjectsRepository } from "../../src/modules/organization/projects-repository";
import { projectsService } from "../../src/modules/organization/projects-service";
import { ticketCreatorService } from "../../src/modules/tickets/create-service";
import type { Actor } from "../../src/shared/auth";
import { db } from "../../src/shared/db/client";
import {
  auditLogs,
  categories,
  divisions,
  notifications,
  projects,
  roles,
  tickets,
  users,
} from "../../src/shared/db/schema";
import { DomainError } from "../../src/shared/errors";

const TEST_USER_AGENT = "pg-ticket-create-concurrency-integration";
const createdCategoryIds: string[] = [];
const createdProjectIds: string[] = [];
const createdTicketIds: string[] = [];
const createdTempUserIds: string[] = [];
const createdTempRoleIds: string[] = [];
const createdTempDivisionIds: string[] = [];

function waitMs(ms: number): Promise<void> {
  return new Promise((resolve) => setTimeout(resolve, ms));
}

async function ensureSeedDivision(): Promise<string> {
  const [existing] = await db.select().from(divisions).where(isNull(divisions.deletedAt)).limit(1);
  if (existing) return existing.id;
  const [inserted] = await db
    .insert(divisions)
    .values({ name: `PgSeedDiv_${Date.now()}` })
    .returning();
  if (!inserted) throw new Error("Failed to create test division");
  createdTempDivisionIds.push(inserted.id);
  return inserted.id;
}

async function ensureSeedUser(divisionId: string) {
  const [existing] = await db.select().from(users).where(eq(users.username, "admin")).limit(1);
  if (existing) return existing;

  let [roleRow] = await db.select().from(roles).where(isNull(roles.deletedAt)).limit(1);
  if (!roleRow) {
    const [insertedRole] = await db
      .insert(roles)
      .values({ name: `PgSeedRole_${Date.now()}`, isSystem: false })
      .returning();
    if (!insertedRole) throw new Error("Failed to create test role");
    createdTempRoleIds.push(insertedRole.id);
    roleRow = insertedRole;
  }

  const [insertedUser] = await db
    .insert(users)
    .values({
      username: `pg_seed_user_${Date.now()}`,
      email: `pg_seed_user_${Date.now()}@fasticket.local`,
      name: "PG Integration Test User",
      passwordHash: "not-used-in-test",
      divisionId,
      roleId: roleRow.id,
      isActive: true,
    })
    .returning();
  if (!insertedUser) throw new Error("Failed to create test user");
  createdTempUserIds.push(insertedUser.id);
  return insertedUser;
}

async function loadSeedContext(): Promise<{
  adminActor: Actor;
  creatorActor: Actor;
  divisionId: string;
}> {
  const divisionId = await ensureSeedDivision();
  const adminRow = await ensureSeedUser(divisionId);

  return {
    adminActor: {
      userId: adminRow.id,
      roleId: adminRow.roleId,
      roleName: "Admin",
      divisionId: adminRow.divisionId,
      permissions: new Set(["category.create", "project.create"]),
    },
    creatorActor: {
      userId: adminRow.id,
      roleId: adminRow.roleId,
      roleName: "User",
      divisionId: adminRow.divisionId,
      permissions: new Set(["ticket.create"]),
    },
    divisionId,
  };
}

async function countActiveTicketsOnArchivedRefs(): Promise<number> {
  const [catViolations, projViolations] = await Promise.all([
    db
      .select({ id: tickets.id })
      .from(tickets)
      .innerJoin(categories, eq(tickets.categoryId, categories.id))
      .where(
        and(isNull(tickets.deletedAt), ne(tickets.status, "Done"), isNotNull(categories.deletedAt)),
      ),
    db
      .select({ id: tickets.id })
      .from(tickets)
      .innerJoin(projects, eq(tickets.projectId, projects.id))
      .where(
        and(isNull(tickets.deletedAt), ne(tickets.status, "Done"), isNotNull(projects.deletedAt)),
      ),
  ]);
  return catViolations.length + projViolations.length;
}

afterAll(async () => {
  if (createdTicketIds.length > 0) {
    await db.delete(notifications).where(inArray(notifications.ticketId, createdTicketIds));
    await db.delete(tickets).where(inArray(tickets.id, createdTicketIds));
  }
  if (createdCategoryIds.length > 0) {
    await db.delete(categories).where(inArray(categories.id, createdCategoryIds));
  }
  if (createdProjectIds.length > 0) {
    await db.delete(projects).where(inArray(projects.id, createdProjectIds));
  }
  if (createdTempUserIds.length > 0) {
    await db.delete(users).where(inArray(users.id, createdTempUserIds));
  }
  if (createdTempRoleIds.length > 0) {
    await db.delete(roles).where(inArray(roles.id, createdTempRoleIds));
  }
  if (createdTempDivisionIds.length > 0) {
    await db.delete(divisions).where(inArray(divisions.id, createdTempDivisionIds));
  }
  await db.delete(auditLogs).where(eq(auditLogs.userAgent, TEST_USER_AGENT));
});

describe("PostgreSQL integration: ticket creation vs category/project delete concurrency (AC-08.02)", () => {
  it("blocks createTicket on FOR SHARE until FOR UPDATE category delete commits, then rejects with VALIDATION_ERROR", async () => {
    const { adminActor, creatorActor, divisionId } = await loadSeedContext();
    const suffix = `${Date.now()}_cat`;
    const meta = { requestId: `req-${suffix}`, ipAddress: "127.0.0.1", userAgent: TEST_USER_AGENT };

    const category = await categoriesService.createCategory(
      adminActor,
      { name: `PgTktCat_${suffix}` },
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
    const createPromise = ticketCreatorService
      .createTicket(
        creatorActor,
        {
          title: "Race Ticket Cat",
          description: "Should fail when category archived",
          categoryId: category.id,
          destinationDivisionId: divisionId,
          projectId: null,
          attachments: [],
        },
        meta,
      )
      .finally(() => {
        createSettled = true;
      });

    await waitMs(150);
    expect(createSettled).toBe(false);

    releaseDeleteTx();
    await deleteTxPromise;

    let createError: unknown;
    try {
      const created = await createPromise;
      createdTicketIds.push(created.id);
    } catch (error) {
      createError = error;
    }

    expect(createError).toBeInstanceOf(DomainError);
    expect((createError as DomainError).code).toBe(ERROR_CODES.VALIDATION_ERROR);
    expect((createError as DomainError).status).toBe(422);
    expect(await countActiveTicketsOnArchivedRefs()).toBe(0);
  });

  it("blocks createTicket on FOR SHARE until FOR UPDATE project delete commits, then rejects with VALIDATION_ERROR", async () => {
    const { adminActor, creatorActor, divisionId } = await loadSeedContext();
    const suffix = `${Date.now()}_proj`;
    const meta = { requestId: `req-${suffix}`, ipAddress: "127.0.0.1", userAgent: TEST_USER_AGENT };

    const category = await categoriesService.createCategory(
      adminActor,
      { name: `PgTktCat_${suffix}` },
      meta,
    );
    createdCategoryIds.push(category.id);

    const project = await projectsService.createProject(
      adminActor,
      { name: `PgTktProj_${suffix}`, startDate: "2026-01-01", endDate: "2026-12-31" },
      meta,
    );
    createdProjectIds.push(project.id);

    let signalLockHeld = () => {};
    const lockHeld = new Promise<void>((resolve) => {
      signalLockHeld = resolve;
    });
    let releaseDeleteTx = () => {};
    const deleteGate = new Promise<void>((resolve) => {
      releaseDeleteTx = resolve;
    });

    const deleteTxPromise = db.transaction(async (tx) => {
      const locked = await drizzleProjectsRepository.lockActiveProjectForUpdate(project.id, tx);
      expect(locked?.id).toBe(project.id);
      signalLockHeld();
      await deleteGate;
      await drizzleProjectsRepository.softDeleteProject(project.id, new Date(), tx);
    });

    await lockHeld;

    let createSettled = false;
    const createPromise = ticketCreatorService
      .createTicket(
        creatorActor,
        {
          title: "Race Ticket Proj",
          description: "Should fail when project archived",
          categoryId: category.id,
          destinationDivisionId: divisionId,
          projectId: project.id,
          attachments: [],
        },
        meta,
      )
      .finally(() => {
        createSettled = true;
      });

    await waitMs(150);
    expect(createSettled).toBe(false);

    releaseDeleteTx();
    await deleteTxPromise;

    let createError: unknown;
    try {
      const created = await createPromise;
      createdTicketIds.push(created.id);
    } catch (error) {
      createError = error;
    }

    expect(createError).toBeInstanceOf(DomainError);
    expect((createError as DomainError).code).toBe(ERROR_CODES.VALIDATION_ERROR);
    expect((createError as DomainError).status).toBe(422);
    expect(await countActiveTicketsOnArchivedRefs()).toBe(0);
  });

  it("issues unique sequential ticket codes under concurrent PostgreSQL creates (AC-08.06)", async () => {
    const { adminActor, creatorActor, divisionId } = await loadSeedContext();
    const suffix = `${Date.now()}_seq`;
    const meta = { requestId: `req-${suffix}`, ipAddress: "127.0.0.1", userAgent: TEST_USER_AGENT };

    const category = await categoriesService.createCategory(
      adminActor,
      { name: `PgTktSeqCat_${suffix}` },
      meta,
    );
    createdCategoryIds.push(category.id);

    const created = await Promise.all(
      Array.from({ length: 5 }, (_, idx) =>
        ticketCreatorService.createTicket(
          creatorActor,
          {
            title: `Concurrent PG Ticket ${idx + 1}`,
            description: "Verifying PostgreSQL sequential ticket codes",
            categoryId: category.id,
            destinationDivisionId: divisionId,
            projectId: null,
            attachments: [],
          },
          { ...meta, requestId: `req-${suffix}-${idx}` },
        ),
      ),
    );

    for (const ticket of created) {
      createdTicketIds.push(ticket.id);
    }

    const persisted = await db
      .select({ id: tickets.id, code: tickets.ticketCode })
      .from(tickets)
      .where(
        inArray(
          tickets.id,
          created.map((t) => t.id),
        ),
      );

    expect(persisted).toHaveLength(5);
    const codes = persisted.map((row) => row.code).sort();
    expect(new Set(codes).size).toBe(5);

    const dayPrefixes = new Set(codes.map((code) => code.slice(0, 12)));
    expect(dayPrefixes.size).toBe(1);

    const seqNums = codes.map((code) => Number(code.slice(13)));
    for (let i = 1; i < seqNums.length; i += 1) {
      expect(seqNums[i]).toBe((seqNums[i - 1] ?? 0) + 1);
    }
  });
});
