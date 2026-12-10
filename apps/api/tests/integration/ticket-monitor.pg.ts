import { afterAll, beforeAll, describe, expect, it } from "bun:test";
import { ERROR_CODES } from "@fasticket/shared";
import { inArray } from "drizzle-orm";
import { ticketMonitorService } from "../../src/modules/tickets/monitor-service";
import { findUserDivisionRef } from "../../src/modules/users/service";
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
let adminActor: Actor;
let archivedCreatorId: string;
let fromDivisionId: string;
let fromDivisionName: string;
let ticketCode: string;
let archivedCreatorTicketCode: string;

async function insertUser(
  username: string,
  divisionId: string,
  roleId: string,
  opts?: { roleName?: Actor["roleName"]; isActive?: boolean; deletedAt?: Date | null },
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
      isActive: opts?.isActive ?? true,
      deletedAt: opts?.deletedAt ?? null,
    })
    .returning({ id: users.id });
  if (!row) throw new Error("Failed to insert test user");
  createdUserIds.push(row.id);
  return {
    userId: row.id,
    roleId,
    roleName: opts?.roleName ?? "User",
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

  fromDivisionId = divFrom.id;
  fromDivisionName = `PgMonFrom_${tag}`;

  creatorActor = await insertUser(`pgmn_cr_${tag}`, divFrom.id, roleRow.id);
  outsiderActor = await insertUser(`pgmn_os_${tag}`, divFrom.id, roleRow.id);
  adminActor = await insertUser(`pgmn_ad_${tag}`, divTo.id, roleRow.id, { roleName: "Admin" });
  const archivedCreator = await insertUser(`pgmn_ar_${tag}`, divFrom.id, roleRow.id, {
    isActive: false,
    deletedAt: new Date(),
  });
  archivedCreatorId = archivedCreator.userId;

  const codePrefix = `TKT-2093${String(Date.now()).slice(-4)}`;
  ticketCode = `${codePrefix}-0001`;
  archivedCreatorTicketCode = `${codePrefix}-0002`;
  const inserted = await db
    .insert(tickets)
    .values([
      {
        ticketCode,
        title: `PG Monitor Ticket ${tag}`,
        description: "Testing PostgreSQL by-code lookup",
        categoryId: catRow.id,
        destinationDivisionId: divTo.id,
        createdById: creatorActor.userId,
        priority: "Medium",
        status: "Open",
      },
      {
        ticketCode: archivedCreatorTicketCode,
        title: `PG Monitor Archived Creator ${tag}`,
        description: "Historical ticket whose creator was archived",
        categoryId: catRow.id,
        destinationDivisionId: divTo.id,
        createdById: archivedCreatorId,
        priority: "Medium",
        status: "Open",
      },
    ])
    .returning({ id: tickets.id });
  if (inserted.length !== 2) throw new Error("Failed to insert test tickets");
  for (const row of inserted) createdTicketIds.push(row.id);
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

  it("resolves creator division via public Users service seam including archived creators (AC-16.03)", async () => {
    const activeRef = await findUserDivisionRef(creatorActor.userId);
    expect(activeRef).toEqual({ userId: creatorActor.userId, divisionId: fromDivisionId });

    const archivedRef = await findUserDivisionRef(archivedCreatorId);
    expect(archivedRef).toEqual({ userId: archivedCreatorId, divisionId: fromDivisionId });

    const missingRef = await findUserDivisionRef("00000000-0000-4000-8000-000000000000");
    expect(missingRef).toBeNull();

    const historical = await ticketMonitorService.getStatusByCode(
      adminActor,
      archivedCreatorTicketCode,
    );
    expect(historical.fromDivision).toEqual({ id: fromDivisionId, name: fromDivisionName });
  });
});
