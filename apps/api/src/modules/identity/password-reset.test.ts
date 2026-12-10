import { describe, expect, it } from "bun:test";
import { ERROR_CODES } from "@fasticket/shared";
import { Elysia } from "elysia";
import type { DbExecutor } from "../../shared/db/client";
import { buildErrorResponse } from "../../shared/error-handler";
import { createRequestId } from "../../shared/http";
import { createMemoryRateLimiter } from "../../shared/rate-limit";
import type { RecordAuditInput } from "../audit/service";
import type { ActiveUserEmailRecord } from "../users/credentials";
import type { LoginService } from "./login-service";
import type { PasswordResetMailPayload } from "./mailer";
import {
  createPasswordResetService,
  FORGOT_ACCEPTED_MESSAGE,
  RESET_SUCCESS_MESSAGE,
} from "./password-reset-service";
import type { RegistrationService } from "./register-service";
import { createIdentityRoutes } from "./routes";
import { hashSessionToken } from "./service";

const USER_ID = "00000000-0000-4000-8000-000000000101";

interface StoredResetToken {
  id: string;
  tokenHash: string;
  userId: string;
  expiresAt: Date;
  usedAt: Date | null;
}

function buildTestHarness(options?: {
  user?: ActiveUserEmailRecord | null;
  now?: () => Date;
  rawToken?: string;
  mailShouldFail?: boolean;
}) {
  const user: ActiveUserEmailRecord | null =
    options?.user === undefined
      ? { id: USER_ID, email: "budi@fasticket.local", name: "Budi" }
      : options.user;
  const tokens: StoredResetToken[] = [];
  const audits: RecordAuditInput[] = [];
  const sentEmails: PasswordResetMailPayload[] = [];
  const revokedUserIds: string[] = [];
  let updatedHash: string | null = null;
  let currentNow = options?.now ? options.now() : new Date("2026-12-09T10:00:00.000Z");

  const resetService = createPasswordResetService({
    runInTransaction: (fn) => fn({} as DbExecutor),
    findActiveUserByEmail: async (email) =>
      user && user.email.toLowerCase() === email.toLowerCase() ? user : null,
    updateActiveUserPasswordHash: async (userId, passwordHash) => {
      if (!user || user.id !== userId) return false;
      updatedHash = passwordHash;
      return true;
    },
    insertResetToken: async (input) => {
      tokens.push({
        id: `tok-${tokens.length + 1}`,
        tokenHash: input.tokenHash,
        userId: input.userId,
        expiresAt: input.expiresAt,
        usedAt: null,
      });
    },
    consumeValidResetToken: async (tokenHash, now) => {
      const match = tokens.find(
        (t) => t.tokenHash === tokenHash && t.usedAt === null && t.expiresAt > now,
      );
      if (!match) return null;
      match.usedAt = now;
      return { id: match.id, userId: match.userId };
    },
    revokeAllSessions: async (userId) => {
      revokedUserIds.push(userId);
    },
    hashPassword: async (password) => `hashed:${password}`,
    generateRawToken: () => options?.rawToken ?? "raw-reset-token-32bytes-mock",
    recordAudit: async (input) => {
      audits.push(input);
    },
    mailer: {
      sendPasswordResetEmail: async (payload) => {
        if (options?.mailShouldFail) throw new Error("SMTP unreachable");
        sentEmails.push(payload);
      },
    },
    rateLimiter: createMemoryRateLimiter(),
    now: () => currentNow,
    resetTtlMinutes: 30,
    appUrl: "http://localhost:5173",
  });

  const noopReg: RegistrationService = {
    register: async () => {
      throw new Error("not used");
    },
    listDivisions: async () => [],
  };
  const noopLogin: LoginService = {
    login: async () => {
      throw new Error("not used");
    },
    logout: async () => {
      throw new Error("not used");
    },
    getCurrentActor: async () => {
      throw new Error("not used");
    },
  };

  const app = new Elysia()
    .onError(({ code, error, set }) => {
      const result = buildErrorResponse(code, error, createRequestId());
      set.status = result.status;
      return result.body;
    })
    .use(createIdentityRoutes(noopReg, noopLogin, resetService));

  return {
    app,
    tokens,
    audits,
    sentEmails,
    revokedUserIds,
    getUpdatedHash: () => updatedHash,
    advanceMinutes: (minutes: number) => {
      currentNow = new Date(currentNow.getTime() + minutes * 60_000);
    },
  };
}

function postJson(path: string, body: unknown, ip = "10.0.0.1"): Request {
  return new Request(`http://localhost${path}`, {
    method: "POST",
    headers: {
      "content-type": "application/json",
      origin: "http://localhost:5173",
      "x-forwarded-for": ip,
    },
    body: JSON.stringify(body),
  });
}

describe("POST /api/v1/auth/forgot-password & /reset-password (US-24)", () => {
  it("returns 202 anti-enumeration response for registered and unregistered emails (AC-24.02, AC-24.03)", async () => {
    const harness = buildTestHarness();

    const resRegistered = await harness.app.handle(
      postJson("/api/v1/auth/forgot-password", { email: "budi@fasticket.local" }),
    );
    expect(resRegistered.status).toBe(202);
    expect(await resRegistered.json()).toEqual({ data: { message: FORGOT_ACCEPTED_MESSAGE } });
    expect(harness.tokens).toHaveLength(1);
    expect(harness.tokens[0]?.tokenHash).toBe(hashSessionToken("raw-reset-token-32bytes-mock"));
    expect(harness.sentEmails).toHaveLength(1);
    expect(harness.sentEmails[0]?.resetUrl).toBe(
      "http://localhost:5173/reset-password?token=raw-reset-token-32bytes-mock",
    );
    expect(harness.audits.map((a) => a.action)).toEqual(["auth.password_reset_requested"]);

    const resUnknown = await harness.app.handle(
      postJson("/api/v1/auth/forgot-password", { email: "unknown@fasticket.local" }),
    );
    expect(resUnknown.status).toBe(202);
    expect(await resUnknown.json()).toEqual({ data: { message: FORGOT_ACCEPTED_MESSAGE } });
    expect(harness.tokens).toHaveLength(1);
    expect(harness.sentEmails).toHaveLength(1);
    expect(harness.audits).toHaveLength(1);
  });

  it("rejects invalid email format with 422 VALIDATION_ERROR (AC-24.04)", async () => {
    const harness = buildTestHarness();

    const res = await harness.app.handle(
      postJson("/api/v1/auth/forgot-password", { email: "not-an-email" }),
    );
    expect(res.status).toBe(422);
    const body = (await res.json()) as { error: { code: string } };
    expect(body.error.code).toBe(ERROR_CODES.VALIDATION_ERROR);
  });

  it("resets password, revokes sessions, audits completion, and rejects replay (AC-24.06, AC-24.09, AC-24.10)", async () => {
    const harness = buildTestHarness();

    await harness.app.handle(
      postJson("/api/v1/auth/forgot-password", { email: "budi@fasticket.local" }),
    );

    const resOk = await harness.app.handle(
      postJson("/api/v1/auth/reset-password", {
        token: "raw-reset-token-32bytes-mock",
        newPassword: "NewStrongPassword123",
      }),
    );
    expect(resOk.status).toBe(200);
    expect(await resOk.json()).toEqual({ data: { message: RESET_SUCCESS_MESSAGE } });
    expect(harness.getUpdatedHash()).toBe("hashed:NewStrongPassword123");
    expect(harness.revokedUserIds).toEqual([USER_ID]);
    expect(harness.audits.map((a) => a.action)).toEqual([
      "auth.password_reset_requested",
      "auth.password_reset_completed",
    ]);

    const resReplay = await harness.app.handle(
      postJson("/api/v1/auth/reset-password", {
        token: "raw-reset-token-32bytes-mock",
        newPassword: "AnotherPassword456",
      }),
    );
    expect(resReplay.status).toBe(400);
    const replayBody = (await resReplay.json()) as { error: { code: string } };
    expect(replayBody.error.code).toBe(ERROR_CODES.INVALID_OR_EXPIRED_TOKEN);
  });

  it("rejects expired or unknown reset tokens (AC-24.09)", async () => {
    const harness = buildTestHarness();

    await harness.app.handle(
      postJson("/api/v1/auth/forgot-password", { email: "budi@fasticket.local" }),
    );
    harness.advanceMinutes(31);

    const resExpired = await harness.app.handle(
      postJson("/api/v1/auth/reset-password", {
        token: "raw-reset-token-32bytes-mock",
        newPassword: "NewStrongPassword123",
      }),
    );
    expect(resExpired.status).toBe(400);
    const body = (await resExpired.json()) as { error: { code: string } };
    expect(body.error.code).toBe(ERROR_CODES.INVALID_OR_EXPIRED_TOKEN);
  });

  it("rejects short newPassword with 422 VALIDATION_ERROR (AC-24.08)", async () => {
    const harness = buildTestHarness();

    const res = await harness.app.handle(
      postJson("/api/v1/auth/reset-password", {
        token: "some-token",
        newPassword: "short",
      }),
    );
    expect(res.status).toBe(422);
    const body = (await res.json()) as { error: { code: string } };
    expect(body.error.code).toBe(ERROR_CODES.VALIDATION_ERROR);
  });

  it("enforces rate limiting on forgot-password requests", async () => {
    const harness = buildTestHarness();

    for (let attempt = 0; attempt < 5; attempt += 1) {
      const res = await harness.app.handle(
        postJson("/api/v1/auth/forgot-password", { email: "budi@fasticket.local" }),
      );
      expect(res.status).toBe(202);
    }

    const blocked = await harness.app.handle(
      postJson("/api/v1/auth/forgot-password", { email: "budi@fasticket.local" }),
    );
    expect(blocked.status).toBe(429);
    const body = (await blocked.json()) as { error: { code: string } };
    expect(body.error.code).toBe(ERROR_CODES.RATE_LIMITED);
  });
});
