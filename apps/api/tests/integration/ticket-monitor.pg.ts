import { afterAll, beforeAll, describe, expect, it } from "bun:test";
import { ERROR_CODES } from "@fasticket/shared";
import { inArray } from "drizzle-orm";
import { ticketMonitorService } from "../../src/modules/tickets/monitor-service";
import type { Actor } from "../../src/shared/auth";
import { db } from "../../src/shared/db/client";
import { categories, divisions, roles, tickets, users } from "../../src/shared/db/schema";

const createdTicketIds: string[] = [];
const createdCategoryIds: string[] = [];
const createdUserIds: string[] = [];
const createdRoleIds: string[] = [];
const createdDivisionIds: string[] = [];

let creatorActor: Actor;
let outsiderActor: Actor;
let ticketCode: string;

async function insertUser(username: string, divisionId: string, roleId: string): Promise<Actor> {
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
    roleName: "User",
    divisionId,
    permissions: new Set(["ticket.read"]),
  };
}

beforeAll(async () => {
  const tag = `${Date.now().toString(36)}_${Math.random().toString(36).slice(2, 6)}`;
  const [divFrom] = await db
    .insert(divisions)
    .values({ name: `PgMonFrom_${tag}` })
    .returning({ id: divisions.id });
  const [divTo] = await db
    .insert(divisions)
    .values({ name: `PgMonTo_${tag}` })
    .returning({ id: divisions.id });
  const [roleRow] = await db
    .insert(roles)
    .values({ name: `PgMonRole_${tag}`, isSystem: false })
    .returning({ id: roles.id });
  const [catRow] = await db
    .insert(categories)
    .values({ name: `PgMonCat_${tag}` })
    .returning({ id: categories.id });
  if (!divFrom || !divTo || !roleRow || !catRow) throw new Error("Failed to seed monitor refs");
  createdDivisionIds.push(divFrom.id, divTo.id);
  createdRoleIds.push(roleRow.id);
  createdCategoryIds.push(catRow.id);

  creatorActor = await insertUser(`pgmn_cr_${tag}`, divFrom.id, roleRow.id);
  outsiderActor = await insertUser(`pgmn_os_${tag}`, divFrom.id, roleRow.id);

  ticketCode = `TKT-2093${String(Date.now()).slice(-4)}-0001`;
  const [row] = await db
    .insert(tickets)
    .values({
      ticketCode,
      title: `PG Monitor Ticket ${tag}`,
      description: "Testing PostgreSQL by-code lookup",
      categoryId: catRow.id,
      destinationDivisionId: divTo.id,
      createdById: creatorActor.userId,
      priority: "Medium",
      status: "Open",
    })
    .returning({ id: tickets.id });
  if (!row) throw new Error("Failed to insert test ticket");
  createdTicketIds.push(row.id);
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

describe("PostgreSQL integration: ticket-code monitoring (BE-S1-16)", () => {
  it("normalizes code case for in-scope lookup and returns generic 404 for missing or out-of-scope tickets (AC-16.03, AC-16.04, AC-16.05)", async () => {
    const found = await ticketMonitorService.getStatusByCode(
      creatorActor,
      ticketCode.toLowerCase(),
    );
    expect(found.code).toBe(ticketCode);
    expect(found.status).toBe("Open");

    await expect(
      ticketMonitorService.getStatusByCode(outsiderActor, ticketCode),
    ).rejects.toMatchObject({ code: ERROR_CODES.NOT_FOUND, status: 404 });

    await expect(
      ticketMonitorService.getStatusByCode(creatorActor, "TKT-20990101-9999"),
    ).rejects.toMatchObject({ code: ERROR_CODES.NOT_FOUND, status: 404 });
  });
});
