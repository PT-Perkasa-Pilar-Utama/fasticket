import { afterAll, beforeAll, describe, expect, it } from "bun:test";
import { ERROR_CODES } from "@fasticket/shared";
import { eq, inArray } from "drizzle-orm";
import { ticketFixedService } from "../../src/modules/tickets/fixed-service";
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

const TEST_UA = "pg-ticket-fixed-integration";
const createdTicketIds: string[] = [];
const createdCategoryIds: string[] = [];
const createdUserIds: string[] = [];
const createdRoleIds: string[] = [];
const createdDivisionIds: string[] = [];

let creatorId: string;
let agentActor: Actor;
let inProgressId: string;
let pendingId: string;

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
    .values({ name: `PgFixInfra_${tag}` })
    .returning({ id: divisions.id });
  const [roleRow] = await db
    .insert(roles)
    .values({ name: `PgFixRole_${tag}`, isSystem: false })
    .returning({ id: roles.id });
  const [catRow] = await db
    .insert(categories)
    .values({ name: `PgFixCat_${tag}` })
    .returning({ id: categories.id });
  if (!divInfra || !roleRow || !catRow) throw new Error("Failed to seed fixed refs");
  createdDivisionIds.push(divInfra.id);
  createdRoleIds.push(roleRow.id);
  createdCategoryIds.push(catRow.id);

  const creator = await insertUser(`pgfx_cr_${tag}`, divInfra.id, roleRow.id, "User");
  creatorId = creator.userId;
  agentActor = await insertUser(`pgfx_ag_${tag}`, divInfra.id, roleRow.id, "Agent");

  const codeBase = `TKT-2090${String(Date.now()).slice(-4)}`;
  const inserted = await db
    .insert(tickets)
    .values([
      {
        ticketCode: `${codeBase}-0001`,
        title: `PG Fixed Active ${tag}`,
        description: "In Progress ticket",
        categoryId: catRow.id,
        destinationDivisionId: divInfra.id,
        createdById: creatorId,
        assigneeId: agentActor.userId,
        priority: "Medium",
        status: "In Progress",
      },
      {
        ticketCode: `${codeBase}-0002`,
        title: `PG Fixed Blocked Pending ${tag}`,
        description: "Pending ticket must block fixed",
        categoryId: catRow.id,
        destinationDivisionId: divInfra.id,
        createdById: creatorId,
        assigneeId: agentActor.userId,
        priority: "Medium",
        status: "Pending",
      },
    ])
    .returning({ id: tickets.id });
  for (const row of inserted) createdTicketIds.push(row.id);
  inProgressId = inserted[0]?.id ?? "";
  pendingId = inserted[1]?.id ?? "";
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

describe("PostgreSQL integration: mark ticket fixed (BE-S1-22)", () => {
  it("transitions In Progress -> Fixed atomically, sets fixedAt, notifies creator, audits, and blocks Pending (AC-22.01, AC-22.02)", async () => {
    const meta = { requestId: "pg-fix-1", ipAddress: "127.0.0.1", userAgent: TEST_UA };

    await expect(ticketFixedService.markFixed(agentActor, pendingId, meta)).rejects.toMatchObject({
      code: ERROR_CODES.INVALID_TRANSITION,
    });

    const fixed = await ticketFixedService.markFixed(agentActor, inProgressId, meta);
    expect(fixed.status).toBe("Fixed");
    expect(fixed.fixedAt).not.toBeNull();

    const notifs = await db
      .select({ userId: notifications.userId, type: notifications.type })
      .from(notifications)
      .where(eq(notifications.ticketId, inProgressId));
    expect(notifs.some((n) => n.userId === creatorId && n.type === "ticket_fixed")).toBe(true);

    const audits = await db
      .select({ action: auditLogs.action })
      .from(auditLogs)
      .where(eq(auditLogs.entityId, inProgressId));
    expect(audits.some((a) => a.action === "ticket.status_changed")).toBe(true);
  });
});
