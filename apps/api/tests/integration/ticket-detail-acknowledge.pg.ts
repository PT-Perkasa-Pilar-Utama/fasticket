import { afterAll, beforeAll, describe, expect, it } from "bun:test";
import { ERROR_CODES } from "@fasticket/shared";
import { eq, inArray } from "drizzle-orm";
import { ticketDetailService } from "../../src/modules/tickets/detail-service";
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

const TEST_UA = "pg-ticket-detail-ack-integration";
const createdTicketIds: string[] = [];
const createdCategoryIds: string[] = [];
const createdUserIds: string[] = [];
const createdRoleIds: string[] = [];
const createdDivisionIds: string[] = [];

interface DetailFixtures {
  ticketId: string;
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

  const [ticketRow] = await db
    .insert(tickets)
    .values({
      ticketCode: `TKT-2097${String(Date.now()).slice(-4)}-0001`,
      title: `PG Detail Ticket ${tag}`,
      description: "Testing PostgreSQL detail and acknowledge",
      categoryId: catRow.id,
      projectId: null,
      destinationDivisionId: divInfra.id,
      createdById: creatorActor.userId,
      priority: "Medium",
      status: "Open",
    })
    .returning({ id: tickets.id });
  if (!ticketRow) throw new Error("Failed to insert test ticket");
  createdTicketIds.push(ticketRow.id);

  fx = { ticketId: ticketRow.id, creatorActor, headInfraActor, outOfScopeUser };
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
  it("returns scoped detail for creator and 404 NOT_FOUND for out-of-scope user (AC-11.01, AC-11.02, AC-11.03)", async () => {
    const detail = await ticketDetailService.getTicketDetail(fx.creatorActor, fx.ticketId);
    expect(detail.id).toBe(fx.ticketId);
    expect(detail.status).toBe("Open");

    await expect(
      ticketDetailService.getTicketDetail(fx.outOfScopeUser, fx.ticketId),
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
    expect(audits.some((a) => a.action === "ticket.status_changed")).toBe(true);
  });
});
