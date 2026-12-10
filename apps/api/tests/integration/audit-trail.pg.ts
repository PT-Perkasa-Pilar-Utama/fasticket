import { afterAll, beforeAll, describe, expect, it } from "bun:test";
import { ERROR_CODES } from "@fasticket/shared";
import { eq, inArray } from "drizzle-orm";
import { auditQueryService } from "../../src/modules/audit/query-service";
import type { Actor } from "../../src/shared/auth";
import { db } from "../../src/shared/db/client";
import { auditLogs, divisions, roles, users } from "../../src/shared/db/schema";

const TEST_UA = "pg-audit-trail-integration";
const createdUserIds: string[] = [];
const createdRoleIds: string[] = [];
const createdDivisionIds: string[] = [];

let adminActor: Actor;
let userActor: Actor;
let targetActorId: string;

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
    permissions: new Set(["user.read"]),
  };
}

beforeAll(async () => {
  const tag = `${Date.now().toString(36)}_${Math.random().toString(36).slice(2, 6)}`;
  const [divRow] = await db
    .insert(divisions)
    .values({ name: `PgAudDiv_${tag}` })
    .returning({ id: divisions.id });
  const [roleRow] = await db
    .insert(roles)
    .values({ name: `PgAudRole_${tag}`, isSystem: false })
    .returning({ id: roles.id });
  if (!divRow || !roleRow) throw new Error("Failed to seed audit refs");
  createdDivisionIds.push(divRow.id);
  createdRoleIds.push(roleRow.id);

  adminActor = await insertUser(`pgau_adm_${tag}`, divRow.id, roleRow.id, "Admin");
  userActor = await insertUser(`pgau_usr_${tag}`, divRow.id, roleRow.id, "User");
  targetActorId = userActor.userId;

  await db.insert(auditLogs).values([
    {
      actorUserId: targetActorId,
      action: "ticket.created",
      entityType: "ticket",
      entityId: null,
      ipAddress: "127.0.0.1",
      userAgent: TEST_UA,
      createdAt: new Date("2026-01-23T08:00:00.000Z"),
    },
    {
      actorUserId: adminActor.userId,
      action: "user.created",
      entityType: "user",
      entityId: null,
      ipAddress: "127.0.0.1",
      userAgent: TEST_UA,
      createdAt: new Date("2026-01-24T08:00:00.000Z"),
    },
  ]);
});

afterAll(async () => {
  await db.delete(auditLogs).where(eq(auditLogs.userAgent, TEST_UA));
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

describe("PostgreSQL integration: Admin audit trail query (BE-S1-18)", () => {
  it("filters audit logs in PostgreSQL by date and actorId with hydrated actor info and forbids non-Admin (AC-18.01, AC-18.02, AC-18.03, AC-18.04)", async () => {
    const byActorAndDate = await auditQueryService.listAuditLogs(adminActor, {
      actorId: targetActorId,
      from: "2026-01-23",
      to: "2026-01-23",
      page: 1,
      pageSize: 20,
    });
    expect(byActorAndDate.data).toHaveLength(1);
    expect(byActorAndDate.meta.total).toBe(1);
    expect(byActorAndDate.data[0]?.action).toBe("ticket.created");
    expect(byActorAndDate.data[0]?.actor?.id).toBe(targetActorId);

    await expect(
      auditQueryService.listAuditLogs(userActor, { page: 1, pageSize: 20 }),
    ).rejects.toMatchObject({ code: ERROR_CODES.FORBIDDEN, status: 403 });
  });

  it("purges audit logs older than 24 months while keeping current-year rows in PostgreSQL (AC-18.01)", async () => {
    const expiredDate = new Date("2023-01-01T00:00:00.000Z");
    const currentYearDate = new Date("2026-06-01T00:00:00.000Z");
    const inserted = await db
      .insert(auditLogs)
      .values([
        {
          actorUserId: targetActorId,
          action: "retention.expired_probe",
          entityType: "ticket",
          entityId: null,
          ipAddress: "127.0.0.1",
          userAgent: TEST_UA,
          createdAt: expiredDate,
        },
        {
          actorUserId: targetActorId,
          action: "retention.current_year_probe",
          entityType: "ticket",
          entityId: null,
          ipAddress: "127.0.0.1",
          userAgent: TEST_UA,
          createdAt: currentYearDate,
        },
      ])
      .returning({ id: auditLogs.id, action: auditLogs.action });

    const expiredId = inserted.find((r) => r.action === "retention.expired_probe")?.id;
    const currentYearId = inserted.find((r) => r.action === "retention.current_year_probe")?.id;
    if (!expiredId || !currentYearId) throw new Error("Failed to insert retention probe rows");

    const deletedCount = await auditQueryService.purgeExpiredLogs();
    expect(deletedCount).toBeGreaterThanOrEqual(1);

    const remaining = await db
      .select({ id: auditLogs.id })
      .from(auditLogs)
      .where(inArray(auditLogs.id, [expiredId, currentYearId]));
    expect(remaining.map((r) => r.id)).toEqual([currentYearId]);
  });
});
