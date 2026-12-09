import { afterAll, beforeAll, describe, expect, it } from "bun:test";
import { ERROR_CODES } from "@fasticket/shared";
import { eq, inArray } from "drizzle-orm";
import { ticketPriorityService } from "../../src/modules/tickets/priority-service";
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

const TEST_UA = "pg-ticket-priority-integration";
const createdTicketIds: string[] = [];
const createdCategoryIds: string[] = [];
const createdUserIds: string[] = [];
const createdRoleIds: string[] = [];
const createdDivisionIds: string[] = [];

interface PriorityFixtures {
  activeTicketId: string;
  doneTicketId: string;
  headInfraActor: Actor;
  otherHeadActor: Actor;
}

let fx: PriorityFixtures;

async function insertHead(username: string, divisionId: string, roleId: string): Promise<Actor> {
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
  if (!row) throw new Error("Failed to insert test head");
  createdUserIds.push(row.id);
  return {
    userId: row.id,
    roleId,
    roleName: "Head of Division",
    divisionId,
    permissions: new Set(["ticket.set_priority"]),
  };
}

beforeAll(async () => {
  const tag = `${Date.now().toString(36)}_${Math.random().toString(36).slice(2, 6)}`;
  const [divInfra] = await db
    .insert(divisions)
    .values({ name: `PgPrioInfra_${tag}` })
    .returning({ id: divisions.id });
  const [divOther] = await db
    .insert(divisions)
    .values({ name: `PgPrioOther_${tag}` })
    .returning({ id: divisions.id });
  const [roleRow] = await db
    .insert(roles)
    .values({ name: `PgPrioRole_${tag}`, isSystem: false })
    .returning({ id: roles.id });
  const [catRow] = await db
    .insert(categories)
    .values({ name: `PgPrioCat_${tag}` })
    .returning({ id: categories.id });
  if (!divInfra || !divOther || !roleRow || !catRow) {
    throw new Error("Failed to seed priority fixtures");
  }
  createdDivisionIds.push(divInfra.id, divOther.id);
  createdRoleIds.push(roleRow.id);
  createdCategoryIds.push(catRow.id);

  const headInfraActor = await insertHead(`pgpr_hd1_${tag}`, divInfra.id, roleRow.id);
  const otherHeadActor = await insertHead(`pgpr_hd2_${tag}`, divOther.id, roleRow.id);

  const codeBase = `TKT-2096${String(Date.now()).slice(-4)}`;
  const [activeRow] = await db
    .insert(tickets)
    .values({
      ticketCode: `${codeBase}-0001`,
      title: `PG Priority Active ${tag}`,
      description: "Active ticket for priority update",
      categoryId: catRow.id,
      destinationDivisionId: divInfra.id,
      createdById: otherHeadActor.userId,
      priority: "Medium",
      status: "Acknowledged",
    })
    .returning({ id: tickets.id });
  const [doneRow] = await db
    .insert(tickets)
    .values({
      ticketCode: `${codeBase}-0002`,
      title: `PG Priority Done ${tag}`,
      description: "Done ticket must reject priority update",
      categoryId: catRow.id,
      destinationDivisionId: divInfra.id,
      createdById: otherHeadActor.userId,
      priority: "Medium",
      status: "Done",
    })
    .returning({ id: tickets.id });
  if (!activeRow || !doneRow) throw new Error("Failed to insert test tickets");
  createdTicketIds.push(activeRow.id, doneRow.id);

  fx = {
    activeTicketId: activeRow.id,
    doneTicketId: doneRow.id,
    headInfraActor,
    otherHeadActor,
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

describe("PostgreSQL integration: ticket priority update (BE-S1-12)", () => {
  it("updates priority in PostgreSQL, audits ticket.priority_changed, and rejects Done or wrong-division Head (AC-12.01, AC-12.02)", async () => {
    const meta = { requestId: "pg-prio-1", ipAddress: "127.0.0.1", userAgent: TEST_UA };
    const updated = await ticketPriorityService.setPriority(
      fx.headInfraActor,
      fx.activeTicketId,
      "Urgent",
      meta,
    );
    expect(updated.priority).toBe("Urgent");

    const audits = await db
      .select({ action: auditLogs.action })
      .from(auditLogs)
      .where(eq(auditLogs.entityId, fx.activeTicketId));
    expect(audits.some((a) => a.action === "ticket.priority_changed")).toBe(true);

    await expect(
      ticketPriorityService.setPriority(fx.headInfraActor, fx.doneTicketId, "High", meta),
    ).rejects.toMatchObject({ code: ERROR_CODES.INVALID_TRANSITION });

    await expect(
      ticketPriorityService.setPriority(fx.otherHeadActor, fx.activeTicketId, "Low", meta),
    ).rejects.toMatchObject({ code: ERROR_CODES.FORBIDDEN, status: 403 });
  });
});
