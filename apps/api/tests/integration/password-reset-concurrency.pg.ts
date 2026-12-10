import { afterAll, describe, expect, it } from "bun:test";
import { ERROR_CODES } from "@fasticket/shared";
import { eq, inArray } from "drizzle-orm";
import { recordAudit } from "../../src/modules/audit/service";
import {
  consumeValidPasswordResetToken,
  insertPasswordResetToken,
} from "../../src/modules/identity/password-reset-repository";
import {
  createPasswordResetService,
  type PasswordResetMessageResult,
  RESET_SUCCESS_MESSAGE,
} from "../../src/modules/identity/password-reset-service";
import { insertSession } from "../../src/modules/identity/repository";
import { hashSessionToken, revokeAllSessions } from "../../src/modules/identity/service";
import {
  findActiveUserByEmail,
  updateActiveUserPasswordHash,
} from "../../src/modules/users/credentials";
import { db } from "../../src/shared/db/client";
import {
  auditLogs,
  divisions,
  passwordResetTokens,
  roles,
  sessions,
  users,
} from "../../src/shared/db/schema";
import { DomainError } from "../../src/shared/errors";
import { createMemoryRateLimiter } from "../../src/shared/rate-limit";

const TEST_USER_AGENT = "pg-password-reset-concurrency-integration";
const createdUserIds: string[] = [];

async function seedResetTestUser(suffix: string): Promise<{ userId: string; rawToken: string }> {
  const [divisionRow] = await db.select({ id: divisions.id }).from(divisions).limit(1);
  const [roleRow] = await db.select({ id: roles.id }).from(roles).limit(1);
  if (!divisionRow || !roleRow) {
    throw new Error("Seed data required: run bun run db:migrate && bun run db:seed first.");
  }

  const initialHash = await Bun.password.hash("InitialPass123", { algorithm: "argon2id" });
  const [createdUser] = await db
    .insert(users)
    .values({
      username: `pg_reset_${suffix}`,
      email: `pg_reset_${suffix}@fasticket.local`,
      name: "PG Reset Concurrency User",
      passwordHash: initialHash,
      divisionId: divisionRow.id,
      roleId: roleRow.id,
      isActive: true,
    })
    .returning({ id: users.id });

  if (!createdUser) throw new Error("Failed to insert test user");
  createdUserIds.push(createdUser.id);

  await insertSession({
    tokenHash: hashSessionToken(`existing-session-${suffix}`),
    userId: createdUser.id,
    expiresAt: new Date(Date.now() + 60 * 60 * 1000),
    ipAddress: "127.0.0.1",
    userAgent: TEST_USER_AGENT,
  });

  const rawToken = `pg-single-use-token-${suffix}`;
  await insertPasswordResetToken({
    tokenHash: hashSessionToken(rawToken),
    userId: createdUser.id,
    expiresAt: new Date(Date.now() + 30 * 60 * 1000),
  });

  return { userId: createdUser.id, rawToken };
}

function buildResetService() {
  return createPasswordResetService({
    runInTransaction: (fn) => db.transaction((tx) => fn(tx)),
    findActiveUserByEmail,
    updateActiveUserPasswordHash,
    insertResetToken: insertPasswordResetToken,
    consumeValidResetToken: consumeValidPasswordResetToken,
    revokeAllSessions,
    hashPassword: (password) => Bun.password.hash(password, { algorithm: "argon2id" }),
    generateRawToken: () => "unused",
    recordAudit,
    mailer: { sendPasswordResetEmail: async () => {} },
    rateLimiter: createMemoryRateLimiter(),
    now: () => new Date(),
    resetTtlMinutes: 30,
    appUrl: "http://localhost:5173",
  });
}

function assertSingleWinner(
  results: readonly PromiseSettledResult<PasswordResetMessageResult>[],
): void {
  const fulfilled = results.filter((r) => r.status === "fulfilled");
  const rejected = results.filter((r) => r.status === "rejected");

  expect(fulfilled).toHaveLength(1);
  expect(rejected).toHaveLength(1);
  expect(fulfilled[0]?.value).toEqual({ message: RESET_SUCCESS_MESSAGE });

  const reason = rejected[0]?.reason;
  expect(reason).toBeInstanceOf(DomainError);
  expect((reason as DomainError).code).toBe(ERROR_CODES.INVALID_OR_EXPIRED_TOKEN);
  expect((reason as DomainError).status).toBe(400);
}

afterAll(async () => {
  if (createdUserIds.length > 0) {
    await db.delete(sessions).where(inArray(sessions.userId, createdUserIds));
    await db.delete(passwordResetTokens).where(inArray(passwordResetTokens.userId, createdUserIds));
    await db.delete(users).where(inArray(users.id, createdUserIds));
  }
  await db.delete(auditLogs).where(eq(auditLogs.userAgent, TEST_USER_AGENT));
});

describe("PostgreSQL integration: concurrent single-use password reset token consumption (BE-S1-24, AC-24.06, AC-24.09, AC-24.10)", () => {
  it("allows at most one concurrent resetPassword request to consume a token and revokes all prior sessions", async () => {
    const suffix = `${Date.now()}_${Math.random().toString(36).slice(2, 8)}`;
    const { userId, rawToken } = await seedResetTestUser(suffix);
    const service = buildResetService();

    const metaA = {
      requestId: `req-a-${suffix}`,
      ipAddress: "127.0.0.1",
      userAgent: TEST_USER_AGENT,
    };
    const metaB = {
      requestId: `req-b-${suffix}`,
      ipAddress: "127.0.0.2",
      userAgent: TEST_USER_AGENT,
    };
    const passwordA = "WinnerPasswordA123";
    const passwordB = "WinnerPasswordB456";

    const [resA, resB] = await Promise.allSettled([
      service.resetPassword({ token: rawToken, newPassword: passwordA }, metaA),
      service.resetPassword({ token: rawToken, newPassword: passwordB }, metaB),
    ]);
    assertSingleWinner([resA, resB]);

    const remainingSessions = await db
      .select({ id: sessions.id })
      .from(sessions)
      .where(eq(sessions.userId, userId));
    expect(remainingSessions).toHaveLength(0);

    const [reloadedUser] = await db
      .select({ passwordHash: users.passwordHash })
      .from(users)
      .where(eq(users.id, userId));
    const winningPassword = resA.status === "fulfilled" ? passwordA : passwordB;
    const losingPassword = resA.status === "fulfilled" ? passwordB : passwordA;
    expect(await Bun.password.verify(winningPassword, reloadedUser?.passwordHash ?? "")).toBe(true);
    expect(await Bun.password.verify(losingPassword, reloadedUser?.passwordHash ?? "")).toBe(false);

    await expect(
      service.resetPassword({ token: rawToken, newPassword: "ThirdAttempt789" }, metaA),
    ).rejects.toMatchObject({
      code: ERROR_CODES.INVALID_OR_EXPIRED_TOKEN,
      status: 400,
    });
  });
});
