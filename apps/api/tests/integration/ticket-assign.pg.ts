import { afterAll, beforeAll, describe, expect, it } from "bun:test";
import { ERROR_CODES } from "@fasticket/shared";
import { and, eq, inArray, isNull } from "drizzle-orm";
import { ticketAssignService } from "../../src/modules/tickets/assign-service";
import type { Actor } from "../../src/shared/auth";
import { db } from "../../src/shared/db/client";
import {
  auditLogs,
  categories,
  divisions,
  notifications,
  roles,
  tickets,
  users,
} from "../../src/shared/db/schema";

const TEST_UA = "pg-ticket-assign-integration";
const createdTicketIds: string[] = [];
const createdCategoryIds: string[] = [];
const createdUserIds: string[] = [];
const createdDivisionIds: string[] = [];

interface AssignFixtures {
  ticketId: string;
  headInfraActor: Actor;
  agentInfraId: string;
  agentOtherDivId: string;
  creatorId: string;
}

let fx: AssignFixtures;

async function insertUser(username: string, divisionId: string, roleId: string): Promise<string> {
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
  return row.id;
}

beforeAll(async () => {
  const tag = `${Date.now().toString(36)}_${Math.random().toString(36).slice(2, 6)}`;
  const [agentRole] = await db
    .select({ id: roles.id })
    .from(roles)
    .where(and(eq(roles.name, "Agent"), isNull(roles.deletedAt)))
    .limit(1);
  if (!agentRole) throw new Error("Seeded Agent role required");

  const [divInfra] = await db
    .insert(divisions)
    .values({ name: `PgAsnInfra_${tag}` })
    .returning({ id: divisions.id });
  const [divOther] = await db
    .insert(divisions)
    .values({ name: `PgAsnOther_${tag}` })
    .returning({ id: divisions.id });
  const [catRow] = await db
    .insert(categories)
    .values({ name: `PgAsnCat_${tag}` })
    .returning({ id: categories.id });
  if (!divInfra || !divOther || !catRow) throw new Error("Failed to seed assign fixtures");
  createdDivisionIds.push(divInfra.id, divOther.id);
  createdCategoryIds.push(catRow.id);

  const headId = await insertUser(`pgas_hd_${tag}`, divInfra.id, agentRole.id);
  const creatorId = await insertUser(`pgas_cr_${tag}`, divOther.id, agentRole.id);
  const agentInfraId = await insertUser(`pgas_ag1_${tag}`, divInfra.id, agentRole.id);
  const agentOtherDivId = await insertUser(`pgas_ag2_${tag}`, divOther.id, agentRole.id);

  const [ticketRow] = await db
    .insert(tickets)
    .values({
      ticketCode: `TKT-2095${String(Date.now()).slice(-4)}-0001`,
      title: `PG Assign Ticket ${tag}`,
      description: "Testing PostgreSQL ticket assignment",
      categoryId: catRow.id,
      destinationDivisionId: divInfra.id,
      createdById: creatorId,
      priority: "Medium",
      status: "Acknowledged",
    })
    .returning({ id: tickets.id });
  if (!ticketRow) throw new Error("Failed to insert test ticket");
  createdTicketIds.push(ticketRow.id);

  fx = {
    ticketId: ticketRow.id,
    headInfraActor: {
      userId: headId,
      roleId: agentRole.id,
      roleName: "Head of Division",
      divisionId: divInfra.id,
      permissions: new Set(["ticket.assign_member"]),
    },
    agentInfraId,
    agentOtherDivId,
    creatorId,
  };
});

afterAll(async () => {
  if (createdTicketIds.length > 0) {
    await db.delete(notifications).where(inArray(notifications.ticketId, createdTicketIds));
    await db.delete(tickets).where(inArray(tickets.id, createdTicketIds));
  }
  if (createdCategoryIds.length > 0) {
    await db.delete(categories).where(inArray(categories.id, createdCategoryIds));
  }
  if (createdUserIds.length > 0) {
    await db.delete(users).where(inArray(users.id, createdUserIds));
  }
  if (createdDivisionIds.length > 0) {
    await db.delete(divisions).where(inArray(divisions.id, createdDivisionIds));
  }
  await db.delete(auditLogs).where(eq(auditLogs.userAgent, TEST_UA));
});

describe("PostgreSQL integration: ticket assignment (BE-S1-13)", () => {
  it("assigns destination-division Agent, transitions Acknowledged -> In Progress, notifies, audits, and rejects wrong-division Agent (AC-13.01, AC-13.02)", async () => {
    const meta = { requestId: "pg-assign-1", ipAddress: "127.0.0.1", userAgent: TEST_UA };

    await expect(
      ticketAssignService.assignTicket(fx.headInfraActor, fx.ticketId, fx.agentOtherDivId, meta),
    ).rejects.toMatchObject({ code: ERROR_CODES.VALIDATION_ERROR, status: 422 });

    const assigned = await ticketAssignService.assignTicket(
      fx.headInfraActor,
      fx.ticketId,
      fx.agentInfraId,
      meta,
    );
    expect(assigned.status).toBe("In Progress");
    expect(assigned.assignee?.id).toBe(fx.agentInfraId);

    const notifs = await db
      .select({ userId: notifications.userId, type: notifications.type })
      .from(notifications)
      .where(eq(notifications.ticketId, fx.ticketId));
    const recipientIds = notifs.map((n) => n.userId);
    expect(recipientIds).toContain(fx.agentInfraId);
    expect(recipientIds).toContain(fx.creatorId);

    const audits = await db
      .select({ action: auditLogs.action })
      .from(auditLogs)
      .where(eq(auditLogs.entityId, fx.ticketId));
    expect(audits.map((a) => a.action)).toContain("ticket.assigned");
    expect(audits.map((a) => a.action)).toContain("ticket.status_changed");
  });
});
