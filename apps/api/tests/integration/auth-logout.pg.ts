import { afterAll, beforeAll, describe, expect, it } from "bun:test";
import { ERROR_CODES } from "@fasticket/shared";
import { eq, inArray } from "drizzle-orm";
import { loginService } from "../../src/modules/identity/login-service";
import { insertSession } from "../../src/modules/identity/repository";
import { hashSessionToken } from "../../src/modules/identity/service";
import { db } from "../../src/shared/db/client";
import { auditLogs, divisions, roles, sessions, users } from "../../src/shared/db/schema";

const TEST_UA = "pg-auth-logout-integration";
const createdUserIds: string[] = [];
const createdRoleIds: string[] = [];
const createdDivisionIds: string[] = [];

let userId: string;
let rawToken: string;

beforeAll(async () => {
  const tag = `${Date.now().toString(36)}_${Math.random().toString(36).slice(2, 6)}`;
  const [divRow] = await db
    .insert(divisions)
    .values({ name: `PgOutDiv_${tag}` })
    .returning({ id: divisions.id });
  const [roleRow] = await db
    .insert(roles)
    .values({ name: `PgOutRole_${tag}`, isSystem: false })
    .returning({ id: roles.id });
  if (!divRow || !roleRow) throw new Error("Failed to seed logout refs");
  createdDivisionIds.push(divRow.id);
  createdRoleIds.push(roleRow.id);

  const [userRow] = await db
    .insert(users)
    .values({
      username: `pgout_${tag}`,
      email: `pgout_${tag}@fasticket.local`,
      name: "PG Logout User",
      passwordHash: "not-used-in-test",
      divisionId: divRow.id,
      roleId: roleRow.id,
      isActive: true,
    })
    .returning({ id: users.id });
  if (!userRow) throw new Error("Failed to insert test user");
  createdUserIds.push(userRow.id);
  userId = userRow.id;

  rawToken = `pg-logout-token-${tag}`;
  await insertSession({
    tokenHash: hashSessionToken(rawToken),
    userId,
    expiresAt: new Date(Date.now() + 60 * 60 * 1000),
    ipAddress: "127.0.0.1",
    userAgent: TEST_UA,
  });
});

afterAll(async () => {
  if (createdUserIds.length > 0) {
    await db.delete(sessions).where(inArray(sessions.userId, createdUserIds));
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

describe("PostgreSQL integration: logout session revocation (BE-S1-17)", () => {
  it("deletes session row in PostgreSQL, records auth.logged_out audit, and invalidates /auth/me (AC-17.01)", async () => {
    const before = await loginService.getCurrentActor(rawToken);
    expect(before.id).toBe(userId);

    const { cookieHeader } = await loginService.logout(rawToken, {
      requestId: "pg-logout-1",
      ipAddress: "127.0.0.1",
      userAgent: TEST_UA,
    });
    expect(cookieHeader).toContain("Max-Age=0");

    const remaining = await db
      .select({ id: sessions.id })
      .from(sessions)
      .where(eq(sessions.userId, userId));
    expect(remaining).toHaveLength(0);

    const audits = await db
      .select({ action: auditLogs.action })
      .from(auditLogs)
      .where(eq(auditLogs.entityId, userId));
    expect(audits.filter((a) => a.action === "auth.logged_out")).toHaveLength(1);

    const repeat = await loginService.logout(rawToken, {
      requestId: "pg-logout-2",
      ipAddress: "127.0.0.1",
      userAgent: TEST_UA,
    });
    expect(repeat.cookieHeader).toContain("Max-Age=0");

    const auditsAfterRepeat = await db
      .select({ action: auditLogs.action })
      .from(auditLogs)
      .where(eq(auditLogs.entityId, userId));
    expect(auditsAfterRepeat.filter((a) => a.action === "auth.logged_out")).toHaveLength(1);

    await expect(loginService.getCurrentActor(rawToken)).rejects.toMatchObject({
      code: ERROR_CODES.UNAUTHENTICATED,
      status: 401,
    });
  });
});
