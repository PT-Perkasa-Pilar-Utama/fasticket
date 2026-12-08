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
  tickets,
  users,
} from "../../src/shared/db/schema";
import { DomainError } from "../../src/shared/errors";

const TEST_USER_AGENT = "pg-ticket-create-concurrency-integration";
const createdCategoryIds: string[] = [];
const createdProjectIds: string[] = [];
const createdTicketIds: string[] = [];

function waitMs(ms: number): Promise<void> {
  return new Promise((resolve) => setTimeout(resolve, ms));
}

async function loadSeedContext(): Promise<{ actor: Actor; divisionId: string }> {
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
      permissions: new Set(["ticket.create", "category.create", "project.create"]),
    },
    divisionId: divRow.id,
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
  await db.delete(auditLogs).where(eq(auditLogs.userAgent, TEST_USER_AGENT));
});

describe("PostgreSQL integration: ticket creation vs category/project delete concurrency (AC-08.02)", () => {
  it("blocks createTicket on FOR SHARE until FOR UPDATE category delete commits, then rejects with VALIDATION_ERROR", async () => {
    const { actor, divisionId } = await loadSeedContext();
    const suffix = `${Date.now()}_cat`;
    const meta = { requestId: `req-${suffix}`, ipAddress: "127.0.0.1", userAgent: TEST_USER_AGENT };

    const category = await categoriesService.createCategory(
      actor,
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
        actor,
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
    const { actor, divisionId } = await loadSeedContext();
    const suffix = `${Date.now()}_proj`;
    const meta = { requestId: `req-${suffix}`, ipAddress: "127.0.0.1", userAgent: TEST_USER_AGENT };

    const category = await categoriesService.createCategory(
      actor,
      { name: `PgTktCat_${suffix}` },
      meta,
    );
    createdCategoryIds.push(category.id);

    const project = await projectsService.createProject(
      actor,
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
        actor,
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
});
