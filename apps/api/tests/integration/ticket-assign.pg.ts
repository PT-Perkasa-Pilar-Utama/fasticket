import { afterAll, beforeAll, describe, expect, it } from "bun:test";
import { ERROR_CODES } from "@fasticket/shared";
import { and, eq, inArray, isNull } from "drizzle-orm";
import { ticketAssignService } from "../../src/modules/tickets/assign-service";
import { listActiveAgentsInDivision } from "../../src/modules/users/lookups";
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
  divInfraId: string;
  emptyDivTicketId: string;
  creatorHeadTicketId: string;
  headInfraActor: Actor;
  otherHeadActor: Actor;
  adminActor: Actor;
  agentInfraAlphaId: string;
  agentInfraAlphaName: string;
  agentInfraZebraId: string;
  agentInfraZebraName: string;
  agentOtherDivId: string;
  creatorId: string;
}

let fx: AssignFixtures;

async function insertUser(
  username: string,
  divisionId: string,
  roleId: string,
  opts?: { name?: string; isActive?: boolean; deletedAt?: Date | null },
): Promise<string> {
  const [row] = await db
    .insert(users)
    .values({
      username,
      email: `${username}@fasticket.local`,
      name: opts?.name ?? username,
      passwordHash: "not-used-in-test",
      divisionId,
      roleId,
      isActive: opts?.isActive ?? true,
      deletedAt: opts?.deletedAt ?? null,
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
  const [userRole] = await db
    .select({ id: roles.id })
    .from(roles)
    .where(and(eq(roles.name, "User"), isNull(roles.deletedAt)))
    .limit(1);
  if (!agentRole || !userRole) throw new Error("Seeded Agent and User roles required");

  const [divInfra] = await db
    .insert(divisions)
    .values({ name: `PgAsnInfra_${tag}` })
    .returning({ id: divisions.id });
  const [divOther] = await db
    .insert(divisions)
    .values({ name: `PgAsnOther_${tag}` })
    .returning({ id: divisions.id });
  const [divEmpty] = await db
    .insert(divisions)
    .values({ name: `PgAsnEmpty_${tag}` })
    .returning({ id: divisions.id });
  const [catRow] = await db
    .insert(categories)
    .values({ name: `PgAsnCat_${tag}` })
    .returning({ id: categories.id });
  if (!divInfra || !divOther || !divEmpty || !catRow) {
    throw new Error("Failed to seed assign fixtures");
  }
  createdDivisionIds.push(divInfra.id, divOther.id, divEmpty.id);
  createdCategoryIds.push(catRow.id);

  const headId = await insertUser(`pgas_hd_${tag}`, divInfra.id, userRole.id);
  const otherHeadId = await insertUser(`pgas_ohd_${tag}`, divOther.id, userRole.id);
  const adminId = await insertUser(`pgas_adm_${tag}`, divOther.id, userRole.id);
  const creatorId = await insertUser(`pgas_cr_${tag}`, divOther.id, userRole.id);

  // Insert out of alphabetical order to verify ORDER BY name ASC, plus excluded users.
  const agentInfraZebraName = `Zebra Agent ${tag}`;
  const agentInfraAlphaName = `Alpha Agent ${tag}`;
  const agentInfraZebraId = await insertUser(`pgas_agz_${tag}`, divInfra.id, agentRole.id, {
    name: agentInfraZebraName,
  });
  const agentInfraAlphaId = await insertUser(`pgas_aga_${tag}`, divInfra.id, agentRole.id, {
    name: agentInfraAlphaName,
  });
  await insertUser(`pgas_aginact_${tag}`, divInfra.id, agentRole.id, {
    name: `Inactive Agent ${tag}`,
    isActive: false,
  });
  await insertUser(`pgas_agdel_${tag}`, divInfra.id, agentRole.id, {
    name: `Deleted Agent ${tag}`,
    deletedAt: new Date(),
  });
  const agentOtherDivId = await insertUser(`pgas_ag2_${tag}`, divOther.id, agentRole.id, {
    name: `Other Div Agent ${tag}`,
  });

  const codePrefix = `TKT-2095${String(Date.now()).slice(-4)}`;
  const insertedTickets = await db
    .insert(tickets)
    .values([
      {
        ticketCode: `${codePrefix}-0001`,
        title: `PG Assign Ticket ${tag}`,
        description: "Testing PostgreSQL ticket assignment",
        categoryId: catRow.id,
        destinationDivisionId: divInfra.id,
        createdById: creatorId,
        priority: "Medium",
        status: "Acknowledged",
      },
      {
        ticketCode: `${codePrefix}-0002`,
        title: `PG Assign Empty Div ${tag}`,
        description: "Ticket in division with no active Agents",
        categoryId: catRow.id,
        destinationDivisionId: divEmpty.id,
        createdById: creatorId,
        priority: "Medium",
        status: "Open",
      },
      {
        ticketCode: `${codePrefix}-0003`,
        title: `PG Assign Creator Other Head ${tag}`,
        description: "Visible to other-division Head who created it",
        categoryId: catRow.id,
        destinationDivisionId: divInfra.id,
        createdById: otherHeadId,
        priority: "Medium",
        status: "Acknowledged",
      },
    ])
    .returning({ id: tickets.id });
  for (const row of insertedTickets) createdTicketIds.push(row.id);

  fx = {
    ticketId: insertedTickets[0]?.id ?? "",
    divInfraId: divInfra.id,
    emptyDivTicketId: insertedTickets[1]?.id ?? "",
    creatorHeadTicketId: insertedTickets[2]?.id ?? "",
    headInfraActor: {
      userId: headId,
      roleId: userRole.id,
      roleName: "Head of Division",
      divisionId: divInfra.id,
      permissions: new Set(["ticket.assign_member"]),
    },
    otherHeadActor: {
      userId: otherHeadId,
      roleId: userRole.id,
      roleName: "Head of Division",
      divisionId: divOther.id,
      permissions: new Set(["ticket.assign_member"]),
    },
    adminActor: {
      userId: adminId,
      roleId: userRole.id,
      roleName: "Admin",
      divisionId: divOther.id,
      permissions: new Set(["ticket.assign_member"]),
    },
    agentInfraAlphaId,
    agentInfraAlphaName,
    agentInfraZebraId,
    agentInfraZebraName,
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
  it("lists only active destination Agents ordered by name with minimal fields, enforces scope/role guards, and supports Head without user.read (AC-13.01)", async () => {
    const options = await ticketAssignService.listAssignableAgents(fx.headInfraActor, fx.ticketId);
    expect(options).toEqual([
      { id: fx.agentInfraAlphaId, name: fx.agentInfraAlphaName },
      { id: fx.agentInfraZebraId, name: fx.agentInfraZebraName },
    ]);
    expect(Object.keys(options[0] ?? {})).toEqual(["id", "name"]);

    const bounded = await listActiveAgentsInDivision(fx.divInfraId, db, 1);
    expect(bounded).toEqual([{ id: fx.agentInfraAlphaId, name: fx.agentInfraAlphaName }]);

    const adminOptions = await ticketAssignService.listAssignableAgents(fx.adminActor, fx.ticketId);
    expect(adminOptions).toEqual(options);

    const emptyOptions = await ticketAssignService.listAssignableAgents(
      fx.adminActor,
      fx.emptyDivTicketId,
    );
    expect(emptyOptions).toEqual([]);

    await expect(
      ticketAssignService.listAssignableAgents(fx.otherHeadActor, fx.ticketId),
    ).rejects.toMatchObject({ code: ERROR_CODES.NOT_FOUND, status: 404 });

    await expect(
      ticketAssignService.listAssignableAgents(fx.otherHeadActor, fx.creatorHeadTicketId),
    ).rejects.toMatchObject({ code: ERROR_CODES.FORBIDDEN, status: 403 });
  });

  it("assigns destination-division Agent, transitions Acknowledged -> In Progress, notifies, audits, and rejects wrong-division Agent (AC-13.01, AC-13.02)", async () => {
    const meta = { requestId: "pg-assign-1", ipAddress: "127.0.0.1", userAgent: TEST_UA };

    await expect(
      ticketAssignService.assignTicket(fx.headInfraActor, fx.ticketId, fx.agentOtherDivId, meta),
    ).rejects.toMatchObject({ code: ERROR_CODES.VALIDATION_ERROR, status: 422 });

    const assigned = await ticketAssignService.assignTicket(
      fx.headInfraActor,
      fx.ticketId,
      fx.agentInfraAlphaId,
      meta,
    );
    expect(assigned.status).toBe("In Progress");
    expect(assigned.assignee?.id).toBe(fx.agentInfraAlphaId);

    const notifs = await db
      .select({ userId: notifications.userId, type: notifications.type })
      .from(notifications)
      .where(eq(notifications.ticketId, fx.ticketId));
    const recipientIds = notifs.map((n) => n.userId);
    expect(recipientIds).toContain(fx.agentInfraAlphaId);
    expect(recipientIds).toContain(fx.creatorId);

    const audits = await db
      .select({ action: auditLogs.action })
      .from(auditLogs)
      .where(eq(auditLogs.entityId, fx.ticketId));
    expect(audits.map((a) => a.action)).toContain("ticket.assigned");
    expect(audits.map((a) => a.action)).toContain("ticket.status_changed");
  });
});
