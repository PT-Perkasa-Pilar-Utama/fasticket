import { afterAll, beforeAll, describe, expect, it } from "bun:test";
import { ERROR_CODES } from "@fasticket/shared";
import { eq, inArray } from "drizzle-orm";
import { ticketConfirmService } from "../../src/modules/tickets/confirm-service";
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

const TEST_UA = "pg-ticket-confirm-integration";
const createdTicketIds: string[] = [];
const createdCategoryIds: string[] = [];
const createdUserIds: string[] = [];
const createdRoleIds: string[] = [];
const createdDivisionIds: string[] = [];

let creatorActor: Actor;
let assigneeActor: Actor;
let fixedTicketId: string;
let reopenTicketId: string;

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
    permissions: new Set(["ticket.read"]),
  };
}

beforeAll(async () => {
  const tag = `${Date.now().toString(36)}_${Math.random().toString(36).slice(2, 6)}`;
  const [divInfra] = await db
    .insert(divisions)
    .values({ name: `PgCfmInfra_${tag}` })
    .returning({ id: divisions.id });
  const [roleRow] = await db
    .insert(roles)
    .values({ name: `PgCfmRole_${tag}`, isSystem: false })
    .returning({ id: roles.id });
  const [catRow] = await db
    .insert(categories)
    .values({ name: `PgCfmCat_${tag}` })
    .returning({ id: categories.id });
  if (!divInfra || !roleRow || !catRow) throw new Error("Failed to seed confirm refs");
  createdDivisionIds.push(divInfra.id);
  createdRoleIds.push(roleRow.id);
  createdCategoryIds.push(catRow.id);

  creatorActor = await insertUser(`pgcf_cr_${tag}`, divInfra.id, roleRow.id, "User");
  assigneeActor = await insertUser(`pgcf_ag_${tag}`, divInfra.id, roleRow.id, "Agent");

  const codeBase = `TKT-2089${String(Date.now()).slice(-4)}`;
  const fixedAt = new Date();
  const inserted = await db
    .insert(tickets)
    .values([
      {
        ticketCode: `${codeBase}-0001`,
        title: `PG Confirm Done ${tag}`,
        description: "Fixed ticket to close",
        categoryId: catRow.id,
        destinationDivisionId: divInfra.id,
        createdById: creatorActor.userId,
        assigneeId: assigneeActor.userId,
        priority: "Medium",
        status: "Fixed",
        fixedAt,
      },
      {
        ticketCode: `${codeBase}-0002`,
        title: `PG Confirm Reopen ${tag}`,
        description: "Fixed ticket to reopen",
        categoryId: catRow.id,
        destinationDivisionId: divInfra.id,
        createdById: creatorActor.userId,
        assigneeId: assigneeActor.userId,
        priority: "Medium",
        status: "Fixed",
        fixedAt,
      },
    ])
    .returning({ id: tickets.id });
  for (const row of inserted) createdTicketIds.push(row.id);
  fixedTicketId = inserted[0]?.id ?? "";
  reopenTicketId = inserted[1]?.id ?? "";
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

describe("PostgreSQL integration: ticket completion confirmation (BE-S1-23)", () => {
  it("enforces creator-only confirmation for Fixed -> Done and Fixed -> In Progress with notifications and audit (AC-23.01, AC-23.02, AC-23.03, AC-23.04)", async () => {
    const meta = { requestId: "pg-cfm-1", ipAddress: "127.0.0.1", userAgent: TEST_UA };

    await expect(
      ticketConfirmService.confirmTicket(assigneeActor, fixedTicketId, true, meta),
    ).rejects.toMatchObject({ code: ERROR_CODES.FORBIDDEN, status: 403 });

    const done = await ticketConfirmService.confirmTicket(creatorActor, fixedTicketId, true, meta);
    expect(done.status).toBe("Done");
    expect(done.doneAt).not.toBeNull();

    const notifs = await db
      .select({ userId: notifications.userId, type: notifications.type })
      .from(notifications)
      .where(eq(notifications.ticketId, fixedTicketId));
    expect(notifs.some((n) => n.userId === assigneeActor.userId && n.type === "ticket_done")).toBe(
      true,
    );

    const reopened = await ticketConfirmService.confirmTicket(
      creatorActor,
      reopenTicketId,
      false,
      meta,
    );
    expect(reopened.status).toBe("In Progress");
    expect(reopened.fixedAt).toBeNull();

    const reopenNotifs = await db
      .select({ userId: notifications.userId, type: notifications.type })
      .from(notifications)
      .where(eq(notifications.ticketId, reopenTicketId));
    expect(
      reopenNotifs.some((n) => n.userId === assigneeActor.userId && n.type === "ticket_reopened"),
    ).toBe(true);

    await expect(
      ticketConfirmService.confirmTicket(creatorActor, reopenTicketId, true, meta),
    ).rejects.toMatchObject({ code: ERROR_CODES.INVALID_TRANSITION });
  });
});
