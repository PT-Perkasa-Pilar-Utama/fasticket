import { Elysia } from "elysia";
import type { DbExecutor } from "../../shared/db/client";
import { buildErrorResponse } from "../../shared/error-handler";
import { createRequestId } from "../../shared/http";
import { createMemoryRateLimiter } from "../../shared/rate-limit";
import type { RecordAuditInput } from "../audit/service";
import type { ActiveUserEmailRecord } from "../users/credentials";
import { createLoginService } from "./login-service";
import type { PasswordResetMailPayload } from "./mailer";
import { createPasswordResetService } from "./password-reset-service";
import type { RegistrationService } from "./register-service";
import { createIdentityRoutes } from "./routes";

export const RESET_USER_ID = "00000000-0000-4000-8000-000000000101";

interface StoredResetToken {
  id: string;
  tokenHash: string;
  userId: string;
  expiresAt: Date;
  usedAt: Date | null;
}

export function buildPasswordResetHarness(options?: {
  user?: ActiveUserEmailRecord | null;
  now?: () => Date;
  rawToken?: string;
  mailShouldFail?: boolean;
}) {
  const user: ActiveUserEmailRecord | null =
    options?.user === undefined
      ? { id: RESET_USER_ID, email: "budi@fasticket.local", name: "Budi" }
      : options.user;
  const tokens: StoredResetToken[] = [];
  const audits: RecordAuditInput[] = [];
  const sentEmails: PasswordResetMailPayload[] = [];
  const revokedUserIds: string[] = [];
  let currentPasswordHash = "hashed:OldPassword123";
  let currentNow = options?.now ? options.now() : new Date("2026-12-09T10:00:00.000Z");

  const resetService = createPasswordResetService({
    runInTransaction: (fn) => fn({} as DbExecutor),
    findActiveUserByEmail: async (email) =>
      user && user.email.toLowerCase() === email.toLowerCase() ? user : null,
    updateActiveUserPasswordHash: async (userId, passwordHash) => {
      if (!user || user.id !== userId) return false;
      currentPasswordHash = passwordHash;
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
  const loginService = createLoginService({
    runInTransaction: (fn) => fn({} as DbExecutor),
    getCredentialByUsername: async (username) =>
      user && username === "budi"
        ? {
            passwordHash: currentPasswordHash,
            user: {
              id: user.id,
              username: "budi",
              name: user.name,
              email: user.email,
              division: { id: "00000000-0000-4000-8000-000000000010", name: "HR" },
              role: { id: "00000000-0000-4000-8000-000000000020", name: "User" },
              isActive: true,
              createdAt: "2026-01-01T00:00:00.000Z",
              updatedAt: "2026-01-01T00:00:00.000Z",
            },
            permissions: ["ticket.read"],
          }
        : null,
    getAuthMeByUserId: async () => null,
    verifyPassword: async (password, hash) => hash === `hashed:${password}`,
    generateRawToken: () => "session-token-mock",
    insertSession: async () => {},
    deleteSessionByTokenHash: async () => {},
    resolveSessionUserId: async () => null,
    recordAudit: async () => {},
    emitAuthEvent: async () => {},
    rateLimiter: createMemoryRateLimiter(),
    now: () => currentNow,
  });

  const app = new Elysia()
    .onError(({ code, error, set }) => {
      const result = buildErrorResponse(code, error, createRequestId());
      set.status = result.status;
      if (result.retryAfterSeconds !== undefined) {
        set.headers["retry-after"] = String(result.retryAfterSeconds);
      }
      return result.body;
    })
    .use(createIdentityRoutes(noopReg, loginService, resetService));

  return {
    app,
    resetService,
    tokens,
    audits,
    sentEmails,
    revokedUserIds,
    getUpdatedHash: () => currentPasswordHash,
    advanceMinutes: (minutes: number) => {
      currentNow = new Date(currentNow.getTime() + minutes * 60_000);
    },
  };
}

export function postAuthJson(path: string, body: unknown, ip = "10.0.0.1"): Request {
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
