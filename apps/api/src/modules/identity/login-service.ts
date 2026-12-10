import { type AuthMeDto, ERROR_CODES, type LoginInput, type UserDto } from "@fasticket/shared";
import { type DbExecutor, db } from "../../shared/db/client";
import { env } from "../../shared/env";
import { DomainError, rateLimitedError, unauthenticatedError } from "../../shared/errors";
import { emitDomainEvent } from "../../shared/events";
import { type RequestMeta, SESSION_COOKIE_NAME } from "../../shared/http";
import { defaultRateLimiter, type RateLimiter } from "../../shared/rate-limit";
import { type RecordAuditInput, recordAudit } from "../audit/service";
import {
  getAuthMeByUserId,
  getCredentialByUsername,
  type UserCredentialRecord,
} from "../users/credentials";
import { deleteSessionByTokenHash, insertSession, type SessionInsertInput } from "./repository";
import { hashSessionToken, resolveSessionUserId } from "./service";

const LOGIN_MAX_ATTEMPTS = 10;
const LOGIN_WINDOW_MS = 15 * 60 * 1000;
const SECONDS_PER_DAY = 86_400;
const MS_PER_SECOND = 1000;
const INVALID_CREDENTIALS_MSG = "Incorrect Username or Password";

export interface LoginResult {
  user: UserDto;
  permissions: string[];
  cookieHeader: string;
}

export interface LoginServiceDeps {
  runInTransaction: <T>(fn: (tx: DbExecutor) => Promise<T>) => Promise<T>;
  getCredentialByUsername: (username: string) => Promise<UserCredentialRecord | null>;
  getAuthMeByUserId: (userId: string) => Promise<AuthMeDto | null>;
  verifyPassword: (password: string, hash: string) => Promise<boolean>;
  generateRawToken: () => string;
  insertSession: (input: SessionInsertInput, tx?: DbExecutor) => Promise<void>;
  deleteSessionByTokenHash: (tokenHash: string, tx?: DbExecutor) => Promise<void>;
  resolveSessionUserId: (rawToken: string, now?: Date) => Promise<string | null>;
  recordAudit: (input: RecordAuditInput, tx?: DbExecutor) => Promise<void>;
  emitLoginEvent: (
    type: "auth.login_succeeded" | "auth.login_failed" | "auth.logged_out",
    payload: unknown,
  ) => Promise<void>;
  rateLimiter: RateLimiter;
  now: () => Date;
}

export interface LoginService {
  login(
    input: LoginInput,
    previousRawToken: string | null,
    meta: RequestMeta,
  ): Promise<LoginResult>;
  logout(rawToken: string | null, meta: RequestMeta): Promise<{ cookieHeader: string }>;
  getCurrentActor(rawToken: string | null): Promise<AuthMeDto>;
}

export function generateSessionToken(): string {
  const bytes = new Uint8Array(32);
  crypto.getRandomValues(bytes);
  return Buffer.from(bytes).toString("base64url");
}

function formatSessionCookieHeader(value: string, maxAgeSeconds: number): string {
  const parts = [
    `${SESSION_COOKIE_NAME}=${value}`,
    "Path=/",
    "HttpOnly",
    "SameSite=Lax",
    `Max-Age=${maxAgeSeconds}`,
  ];
  if (env.SESSION_COOKIE_SECURE) {
    parts.push("Secure");
  }
  return parts.join("; ");
}

export function buildClearSessionCookieHeader(): string {
  return formatSessionCookieHeader("", 0);
}

export function buildSessionCookieHeader(rawToken: string, maxAgeSeconds: number): string {
  return formatSessionCookieHeader(rawToken, maxAgeSeconds);
}

async function recordFailedLoginBestEffort(
  deps: LoginServiceDeps,
  username: string,
  meta: RequestMeta,
): Promise<void> {
  try {
    await deps.recordAudit({
      actorUserId: null,
      action: "auth.login_failed",
      entityType: "user",
      entityId: null,
      metadata: { username },
      ipAddress: meta.ipAddress,
      userAgent: meta.userAgent,
    });
    await deps.emitLoginEvent("auth.login_failed", { username });
  } catch (error) {
    console.error({ event: "login_failed_audit_error", requestId: meta.requestId, error });
  }
}

export function createLoginService(deps: LoginServiceDeps): LoginService {
  return {
    async login(input, previousRawToken, meta) {
      const rateKey = `login:${meta.ipAddress ?? "local"}:${input.username.toLowerCase()}`;
      const limit = deps.rateLimiter.consume(
        rateKey,
        LOGIN_MAX_ATTEMPTS,
        LOGIN_WINDOW_MS,
        deps.now().getTime(),
      );
      if (!limit.allowed) {
        throw rateLimitedError(limit.retryAfterSeconds);
      }

      const credential = await deps.getCredentialByUsername(input.username);
      const isPasswordValid = credential
        ? await deps.verifyPassword(input.password, credential.passwordHash)
        : false;

      if (!credential || !isPasswordValid) {
        await recordFailedLoginBestEffort(deps, input.username, meta);
        throw new DomainError(ERROR_CODES.INVALID_CREDENTIALS, 401, INVALID_CREDENTIALS_MSG);
      }

      const rawToken = deps.generateRawToken();
      const tokenHash = hashSessionToken(rawToken);
      const maxAgeSeconds = env.SESSION_TTL_DAYS * SECONDS_PER_DAY;
      const expiresAt = new Date(deps.now().getTime() + maxAgeSeconds * MS_PER_SECOND);

      await deps.runInTransaction(async (tx) => {
        if (previousRawToken) {
          await deps.deleteSessionByTokenHash(hashSessionToken(previousRawToken), tx);
        }
        await deps.insertSession(
          {
            tokenHash,
            userId: credential.user.id,
            expiresAt,
            ipAddress: meta.ipAddress,
            userAgent: meta.userAgent,
          },
          tx,
        );
        await deps.recordAudit(
          {
            actorUserId: credential.user.id,
            action: "auth.login_succeeded",
            entityType: "user",
            entityId: credential.user.id,
            metadata: { username: credential.user.username },
            ipAddress: meta.ipAddress,
            userAgent: meta.userAgent,
          },
          tx,
        );
      });

      await deps.emitLoginEvent("auth.login_succeeded", { userId: credential.user.id });

      return {
        user: credential.user,
        permissions: credential.permissions,
        cookieHeader: buildSessionCookieHeader(rawToken, maxAgeSeconds),
      };
    },

    async logout(rawToken, meta) {
      if (!rawToken) throw unauthenticatedError();
      const userId = await deps.resolveSessionUserId(rawToken, deps.now());
      if (!userId) {
        return { cookieHeader: buildClearSessionCookieHeader() };
      }

      const tokenHash = hashSessionToken(rawToken);
      await deps.runInTransaction(async (tx) => {
        await deps.deleteSessionByTokenHash(tokenHash, tx);
        await deps.recordAudit(
          {
            actorUserId: userId,
            action: "auth.logged_out",
            entityType: "user",
            entityId: userId,
            ipAddress: meta.ipAddress,
            userAgent: meta.userAgent,
          },
          tx,
        );
      });

      try {
        await deps.emitLoginEvent("auth.logged_out", { userId });
      } catch (error) {
        console.error({ event: "logout_event_emit_error", requestId: meta.requestId, error });
      }

      return { cookieHeader: buildClearSessionCookieHeader() };
    },

    async getCurrentActor(rawToken) {
      if (!rawToken) throw unauthenticatedError();
      const userId = await deps.resolveSessionUserId(rawToken, deps.now());
      if (!userId) throw unauthenticatedError();
      const actor = await deps.getAuthMeByUserId(userId);
      if (!actor) throw unauthenticatedError();
      return actor;
    },
  };
}

export const loginService: LoginService = createLoginService({
  runInTransaction: (fn) => db.transaction((tx) => fn(tx)),
  getCredentialByUsername,
  getAuthMeByUserId,
  verifyPassword: (password, hash) => Bun.password.verify(password, hash),
  generateRawToken: generateSessionToken,
  insertSession,
  deleteSessionByTokenHash,
  resolveSessionUserId,
  recordAudit,
  emitLoginEvent: async (type, payload) => {
    await emitDomainEvent({ type, payload, occurredAt: new Date() });
  },
  rateLimiter: defaultRateLimiter,
  now: () => new Date(),
});
