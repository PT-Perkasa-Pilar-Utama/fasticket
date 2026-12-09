import { afterAll, beforeAll, describe, expect, it } from "bun:test";
import { ERROR_CODES } from "@fasticket/shared";
import { eq, inArray } from "drizzle-orm";
import { recordAudit } from "../../src/modules/audit/service";
import { localAttachmentStore } from "../../src/modules/tickets/attachment-store";
import {
  createTicketDetailService,
  drizzleTicketDetailRepository,
  ticketDetailService,
} from "../../src/modules/tickets/detail-service";
import type { Actor } from "../../src/shared/auth";
import { db } from "../../src/shared/db/client";
import {
  auditLogs,
  categories,
  divisions,
  roles,
  tickets,
  users,
} from "../../src/shared/db/schema";
import { DomainError } from "../../src/shared/errors";

const TEST_UA = "pg-ticket-detail-ack-integration";
const createdTicketIds: string[] = [];
const createdCategoryIds: string[] = [];
const createdUserIds: string[] = [];
const createdRoleIds: string[] = [];
const createdDivisionIds: string[] = [];

interface DetailFixtures {
  ticketId: string;
  raceTicketId: string;
  rollbackTicketId: string;
  deletedTicketId: string;
  creatorActor: Actor;
  headInfraActor: Actor;
  outOfScopeUser: Actor;
}

let fx: DetailFixtures;

async function insertUser(
  username: string,
  divisionId: string,
  roleId: string,
  roleName: Actor["roleName"],
): Promise<Actor> {
  const [row] = await db
    .insert(users)
    .values({
      username,
      email: `${username}@fasticket.local`,
      name: username,
      passwordHash: "not-used-in-test",
      divisionId,
      roleId,
      isActive: true,
    })
    .returning({ id: users.id });
  if (!row) throw new Error("Failed to insert test user");
  createdUserIds.push(row.id);
  return {
    userId: row.id,
    roleId,
    roleName,
    divisionId,
    permissions: new Set(["ticket.read", "ticket.update"]),
  };
}

async function insertOpenTicket(
  code: string,
  title: string,
  categoryId: string,
  destinationDivisionId: string,
  createdById: string,
  deletedAt: Date | null = null,
): Promise<string> {
  const [row] = await db
    .insert(tickets)
    .values({
      ticketCode: code,
      title,
      description: "Testing PostgreSQL detail and acknowledge",
      categoryId,
      projectId: null,
      destinationDivisionId,
      createdById,
      priority: "Medium",
      status: "Open",
      deletedAt,
    })
    .returning({ id: tickets.id });
  if (!row) throw new Error("Failed to insert test ticket");
  createdTicketIds.push(row.id);
  return row.id;
}

beforeAll(async () => {
  const tag = `${Date.now().toString(36)}_${Math.random().toString(36).slice(2, 6)}`;
  const [divInfra] = await db
    .insert(divisions)
    .values({ name: `PgDetInfra_${tag}` })
    .returning({ id: divisions.id });
  const [divHr] = await db
    .insert(divisions)
    .values({ name: `PgDetHr_${tag}` })
    .returning({ id: divisions.id });
  const [roleRow] = await db
    .insert(roles)
    .values({ name: `PgDetRole_${tag}`, isSystem: false })
    .returning({ id: roles.id });
  const [catRow] = await db
    .insert(categories)
    .values({ name: `PgDetCat_${tag}` })
    .returning({ id: categories.id });
  if (!divInfra || !divHr || !roleRow || !catRow) {
    throw new Error("Failed to seed detail test refs");
  }
  createdDivisionIds.push(divInfra.id, divHr.id);
  createdRoleIds.push(roleRow.id);
  createdCategoryIds.push(catRow.id);

  const creatorActor = await insertUser(`pgdet_cr_${tag}`, divHr.id, roleRow.id, "User");
  const headInfraActor = await insertUser(
    `pgdet_hd_${tag}`,
    divInfra.id,
    roleRow.id,
    "Head of Division",
  );
  const outOfScopeUser = await insertUser(`pgdet_os_${tag}`, divHr.id, roleRow.id, "User");

  const codeBase = `TKT-2097${String(Date.now()).slice(-4)}`;
  const ticketId = await insertOpenTicket(
    `${codeBase}-0001`,
    `PG Detail Ticket ${tag}`,
    catRow.id,
    divInfra.id,
    creatorActor.userId,
  );
  const raceTicketId = await insertOpenTicket(
    `${codeBase}-0002`,
    `PG Race Ack Ticket ${tag}`,
    catRow.id,
    divInfra.id,
    creatorActor.userId,
  );
  const rollbackTicketId = await insertOpenTicket(
    `${codeBase}-0003`,
    `PG Rollback Ack Ticket ${tag}`,
    catRow.id,
    divInfra.id,
    creatorActor.userId,
  );
  const deletedTicketId = await insertOpenTicket(
    `${codeBase}-0004`,
    `PG Deleted Ack Ticket ${tag}`,
    catRow.id,
    divInfra.id,
    creatorActor.userId,
    new Date(),
  );

  fx = {
    ticketId,
    raceTicketId,
    rollbackTicketId,
    deletedTicketId,
    creatorActor,
    headInfraActor,
    outOfScopeUser,
  };
});

afterAll(async () => {
  if (createdTicketIds.length > 0) {
    await db.delete(tickets).where(inArray(tickets.id, createdTicketIds));
  }
  if (createdCategoryIds.length > 0) {
    await db.delete(categories).where(inArray(categories.id, createdCategoryIds));
  }
  if (createdUserIds.length > 0) {
    await db.delete(users).where(inArray(users.id, createdUserIds));
  }
  if (createdRoleIds.length > 0) {
    await db.delete(roles).where(inArray(roles.id, createdRoleIds));
  }
  if (createdDivisionIds.length > 0) {
    await db.delete(divisions).where(inArray(divisions.id, createdDivisionIds));
  }
  await db.delete(auditLogs).where(eq(auditLogs.userAgent, TEST_UA));
});

describe("PostgreSQL integration: ticket detail and acknowledge (BE-S1-11)", () => {
  it("returns scoped detail for creator and 404 NOT_FOUND for out-of-scope or soft-deleted ticket (AC-11.01, AC-11.02, AC-11.03)", async () => {
    const detail = await ticketDetailService.getTicketDetail(fx.creatorActor, fx.ticketId);
    expect(detail.id).toBe(fx.ticketId);
    expect(detail.status).toBe("Open");

    await expect(
      ticketDetailService.getTicketDetail(fx.outOfScopeUser, fx.ticketId),
    ).rejects.toMatchObject({ code: ERROR_CODES.NOT_FOUND, status: 404 });

    const meta = { requestId: "pg-ack-del", ipAddress: "127.0.0.1", userAgent: TEST_UA };
    await expect(
      ticketDetailService.acknowledgeTicket(fx.headInfraActor, fx.deletedTicketId, meta),
    ).rejects.toMatchObject({ code: ERROR_CODES.NOT_FOUND, status: 404 });
  });

  it("acknowledges Open -> Acknowledged atomically with audit and stays idempotent (AC-11.04, AC-11.10)", async () => {
    const meta = { requestId: "pg-ack-1", ipAddress: "127.0.0.1", userAgent: TEST_UA };
    const acked = await ticketDetailService.acknowledgeTicket(fx.headInfraActor, fx.ticketId, meta);
    expect(acked.status).toBe("Acknowledged");
    expect(acked.acknowledgedAt).not.toBeNull();

    const again = await ticketDetailService.acknowledgeTicket(fx.headInfraActor, fx.ticketId, meta);
    expect(again.status).toBe("Acknowledged");

    const audits = await db
      .select({ action: auditLogs.action })
      .from(auditLogs)
      .where(eq(auditLogs.entityId, fx.ticketId));
    expect(audits.filter((a) => a.action === "ticket.status_changed")).toHaveLength(1);
  });

  it("commits exactly one transition, audit, and event under concurrent acknowledge calls and returns 409 CONFLICT to the loser (AC-11.04)", async () => {
    const emitted: Array<{ ticketId: string; from: string; to: string }> = [];
    const raceService = createTicketDetailService({
      repository: drizzleTicketDetailRepository,
      attachmentStore: localAttachmentStore,
      recordAudit,
      emitStatusChanged: async (payload) => {
        emitted.push(payload);
      },
      now: () => new Date(),
    });

    const metaA = { requestId: "pg-race-a", ipAddress: "127.0.0.1", userAgent: TEST_UA };
    const metaB = { requestId: "pg-race-b", ipAddress: "127.0.0.2", userAgent: TEST_UA };

    const results = await Promise.allSettled([
      raceService.acknowledgeTicket(fx.headInfraActor, fx.raceTicketId, metaA),
      raceService.acknowledgeTicket(fx.headInfraActor, fx.raceTicketId, metaB),
    ]);

    const fulfilled = results.filter((r) => r.status === "fulfilled");
    const rejected = results.filter((r) => r.status === "rejected");

    expect(fulfilled).toHaveLength(1);
    expect(rejected).toHaveLength(1);
    expect(fulfilled[0]?.value.status).toBe("Acknowledged");
    const reason = rejected[0]?.reason;
    expect(reason).toBeInstanceOf(DomainError);
    expect((reason as DomainError).code).toBe(ERROR_CODES.CONFLICT);
    expect((reason as DomainError).status).toBe(409);

    expect(emitted).toHaveLength(1);
    const audits = await db
      .select({ action: auditLogs.action })
      .from(auditLogs)
      .where(eq(auditLogs.entityId, fx.raceTicketId));
    expect(audits.filter((a) => a.action === "ticket.status_changed")).toHaveLength(1);
  });

  it("rolls back status change in PostgreSQL when audit insert fails inside the transaction (AC-11.04)", async () => {
    const emitted: Array<{ ticketId: string; from: string; to: string }> = [];
    const failingAuditService = createTicketDetailService({
      repository: drizzleTicketDetailRepository,
      attachmentStore: localAttachmentStore,
      recordAudit: async () => {
        throw new Error("Simulated audit insert failure");
      },
      emitStatusChanged: async (payload) => {
        emitted.push(payload);
      },
      now: () => new Date(),
    });

    const meta = { requestId: "pg-rb-1", ipAddress: "127.0.0.1", userAgent: TEST_UA };
    await expect(
      failingAuditService.acknowledgeTicket(fx.headInfraActor, fx.rollbackTicketId, meta),
    ).rejects.toThrow("Simulated audit insert failure");

    const [row] = await db
      .select({ status: tickets.status, acknowledgedAt: tickets.acknowledgedAt })
      .from(tickets)
      .where(eq(tickets.id, fx.rollbackTicketId));
    expect(row?.status).toBe("Open");
    expect(row?.acknowledgedAt).toBeNull();
    expect(emitted).toHaveLength(0);
  });
});
