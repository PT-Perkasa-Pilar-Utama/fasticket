import { afterAll, beforeAll, describe, expect, it } from "bun:test";
import { ERROR_CODES } from "@fasticket/shared";
import { eq, inArray } from "drizzle-orm";
import { ticketPendingService } from "../../src/modules/tickets/pending-service";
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

const TEST_UA = "pg-ticket-pending-integration";
const createdTicketIds: string[] = [];
const createdCategoryIds: string[] = [];
const createdUserIds: string[] = [];
const createdRoleIds: string[] = [];
const createdDivisionIds: string[] = [];

let creatorId: string;
let agentActor: Actor;
let ticketId: string;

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
    permissions: new Set(["ticket.update"]),
  };
}

beforeAll(async () => {
  const tag = `${Date.now().toString(36)}_${Math.random().toString(36).slice(2, 6)}`;
  const [divInfra] = await db
    .insert(divisions)
    .values({ name: `PgPndInfra_${tag}` })
    .returning({ id: divisions.id });
  const [roleRow] = await db
    .insert(roles)
    .values({ name: `PgPndRole_${tag}`, isSystem: false })
    .returning({ id: roles.id });
  const [catRow] = await db
    .insert(categories)
    .values({ name: `PgPndCat_${tag}` })
    .returning({ id: categories.id });
  if (!divInfra || !roleRow || !catRow) throw new Error("Failed to seed pending refs");
  createdDivisionIds.push(divInfra.id);
  createdRoleIds.push(roleRow.id);
  createdCategoryIds.push(catRow.id);

  const creator = await insertUser(`pgpn_cr_${tag}`, divInfra.id, roleRow.id, "User");
  creatorId = creator.userId;
  agentActor = await insertUser(`pgpn_ag_${tag}`, divInfra.id, roleRow.id, "Agent");

  const [row] = await db
    .insert(tickets)
    .values({
      ticketCode: `TKT-2091${String(Date.now()).slice(-4)}-0001`,
      title: `PG Pending Ticket ${tag}`,
      description: "Testing PostgreSQL pending and resume",
      categoryId: catRow.id,
      destinationDivisionId: divInfra.id,
      createdById: creatorId,
      assigneeId: agentActor.userId,
      priority: "Medium",
      status: "In Progress",
    })
    .returning({ id: tickets.id });
  if (!row) throw new Error("Failed to insert test ticket");
  createdTicketIds.push(row.id);
  ticketId = row.id;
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
  if (createdRoleIds.length > 0) {
    await db.delete(roles).where(inArray(roles.id, createdRoleIds));
  }
  if (createdDivisionIds.length > 0) {
    await db.delete(divisions).where(inArray(divisions.id, createdDivisionIds));
  }
  await db.delete(auditLogs).where(eq(auditLogs.userAgent, TEST_UA));
});

describe("PostgreSQL integration: ticket pending and resume transitions (BE-S1-21)", () => {
  it("transitions In Progress -> Pending -> In Progress atomically, notifies creator, preserves pending history, and rejects invalid transition (AC-21.01, AC-21.02, AC-21.03, AC-21.04)", async () => {
    const meta = { requestId: "pg-pnd-1", ipAddress: "127.0.0.1", userAgent: TEST_UA };
    const pended = await ticketPendingService.markPending(
      agentActor,
      ticketId,
      { estimate: 2, range: "Days", reason: "Menunggu konfirmasi vendor" },
      meta,
    );
    expect(pended.status).toBe("Pending");
    expect(pended.pending?.estimate).toBe(2);
    expect(pended.pending?.range).toBe("Days");

    const notifs = await db
      .select({ userId: notifications.userId, type: notifications.type })
      .from(notifications)
      .where(eq(notifications.ticketId, ticketId));
    expect(notifs.some((n) => n.userId === creatorId && n.type === "ticket_pending")).toBe(true);

    const resumed = await ticketPendingService.resumeTicket(agentActor, ticketId, meta);
    expect(resumed.status).toBe("In Progress");
    expect(resumed.pending?.reason).toBe("Menunggu konfirmasi vendor");

    await expect(
      ticketPendingService.resumeTicket(agentActor, ticketId, meta),
    ).rejects.toMatchObject({ code: ERROR_CODES.INVALID_TRANSITION });
  });
});
