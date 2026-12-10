import { afterAll, beforeAll, describe, expect, it } from "bun:test";
import { inArray } from "drizzle-orm";
import { reportingService } from "../../src/modules/reporting/service";
import type { Actor } from "../../src/shared/auth";
import { db } from "../../src/shared/db/client";
import { categories, divisions, roles, tickets, users } from "../../src/shared/db/schema";

const createdTicketIds: string[] = [];
const createdCategoryIds: string[] = [];
const createdUserIds: string[] = [];
const createdRoleIds: string[] = [];
const createdDivisionIds: string[] = [];

let userHr: Actor;
let headInfra: Actor;
let divInfraId: string;
let softDeletedId: string;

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
    .values({ name: `PgDashInfra_${tag}` })
    .returning({ id: divisions.id });
  const [divHr] = await db
    .insert(divisions)
    .values({ name: `PgDashHr_${tag}` })
    .returning({ id: divisions.id });
  const [roleRow] = await db
    .insert(roles)
    .values({ name: `PgDashRole_${tag}`, isSystem: false })
    .returning({ id: roles.id });
  const [catRow] = await db
    .insert(categories)
    .values({ name: `PgDashCat_${tag}` })
    .returning({ id: categories.id });
  if (!divInfra || !divHr || !roleRow || !catRow) throw new Error("Failed to seed dashboard refs");
  divInfraId = divInfra.id;
  createdDivisionIds.push(divInfra.id, divHr.id);
  createdRoleIds.push(roleRow.id);
  createdCategoryIds.push(catRow.id);

  userHr = await insertUser(`pgds_hr_${tag}`, divHr.id, roleRow.id, "User");
  headInfra = await insertUser(`pgds_hd_${tag}`, divInfra.id, roleRow.id, "Head of Division");
  const otherUser = await insertUser(`pgds_ot_${tag}`, divHr.id, roleRow.id, "User");

  const codeBase = `TKT-2094${String(Date.now()).slice(-4)}`;
  const inserted = await db
    .insert(tickets)
    .values([
      {
        ticketCode: `${codeBase}-0001`,
        title: `PG Dash Open ${tag}`,
        description: "Open ticket",
        categoryId: catRow.id,
        destinationDivisionId: divInfra.id,
        createdById: userHr.userId,
        priority: "Medium",
        status: "Open",
      },
      {
        ticketCode: `${codeBase}-0002`,
        title: `PG Dash Done ${tag}`,
        description: "Done ticket",
        categoryId: catRow.id,
        destinationDivisionId: divInfra.id,
        createdById: otherUser.userId,
        priority: "High",
        status: "Done",
      },
      {
        ticketCode: `${codeBase}-0003`,
        title: `PG Dash Deleted ${tag}`,
        description: "Soft deleted ticket",
        categoryId: catRow.id,
        destinationDivisionId: divInfra.id,
        createdById: userHr.userId,
        priority: "Low",
        status: "Open",
        deletedAt: new Date(),
      },
    ])
    .returning({ id: tickets.id });
  for (const row of inserted) createdTicketIds.push(row.id);
  softDeletedId = inserted[2]?.id ?? "";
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
});

describe("PostgreSQL integration: scoped dashboard aggregates (BE-S1-15)", () => {
  it("computes scoped totals by status/division and recentTickets excluding soft-deleted rows (AC-15.01, AC-15.02, AC-15.03, AC-15.04)", async () => {
    const userSummary = await reportingService.getDashboard(userHr);
    expect(userSummary.total).toBe(1);
    expect(userSummary.byStatus.Open).toBe(1);
    expect(userSummary.byStatus.Done).toBe(0);
    expect(userSummary.recentTickets.map((t) => t.id)).not.toContain(softDeletedId);

    const headSummary = await reportingService.getDashboard(headInfra);
    expect(headSummary.total).toBe(2);
    expect(headSummary.byStatus.Open).toBe(1);
    expect(headSummary.byStatus.Done).toBe(1);
    const infraBucket = headSummary.byDivision.find((d) => d.division.id === divInfraId);
    expect(infraBucket?.count).toBe(2);
    expect(headSummary.recentTickets.length).toBeLessThanOrEqual(10);
    expect(headSummary.recentTickets.map((t) => t.id)).not.toContain(softDeletedId);
  });
});
