import { ERROR_CODES, type ForgotPasswordInput, type ResetPasswordInput } from "@fasticket/shared";
import { type DbExecutor, db } from "../../shared/db/client";
import { env } from "../../shared/env";
import { DomainError, rateLimitedError } from "../../shared/errors";
import type { RequestMeta } from "../../shared/http";
import { defaultRateLimiter, type RateLimiter } from "../../shared/rate-limit";
import { type RecordAuditInput, recordAudit } from "../audit/service";
import {
  type ActiveUserEmailRecord,
  findActiveUserByEmail,
  updateActiveUserPasswordHash,
} from "../users/credentials";
import { generateSessionToken } from "./login-service";
import { type PasswordResetMailer, smtpPasswordResetMailer } from "./mailer";
import {
  type ConsumedResetToken,
  consumeValidPasswordResetToken,
  insertPasswordResetToken,
  type PasswordResetTokenInsertInput,
} from "./password-reset-repository";
import { hashSessionToken, revokeAllSessions } from "./service";

const FORGOT_MAX_ATTEMPTS = 5;
const FORGOT_WINDOW_MS = 60 * 60 * 1000;
const RESET_MAX_ATTEMPTS = 10;
const RESET_WINDOW_MS = 15 * 60 * 1000;
const MS_PER_MINUTE = 60_000;

export const FORGOT_ACCEPTED_MESSAGE = "If the email is registered, a reset link has been sent";
export const RESET_SUCCESS_MESSAGE = "Password Reset Successfully";
export const INVALID_RESET_TOKEN_MESSAGE = "Reset link is invalid or has expired";

export interface PasswordResetMessageResult {
  message: string;
}

export interface PasswordResetService {
  forgotPassword(
    input: ForgotPasswordInput,
    meta: RequestMeta,
  ): Promise<PasswordResetMessageResult>;
  resetPassword(input: ResetPasswordInput, meta: RequestMeta): Promise<PasswordResetMessageResult>;
}

export interface PasswordResetServiceDeps {
  runInTransaction: <T>(fn: (tx: DbExecutor) => Promise<T>) => Promise<T>;
  findActiveUserByEmail: (email: string) => Promise<ActiveUserEmailRecord | null>;
  updateActiveUserPasswordHash: (
    userId: string,
    passwordHash: string,
    updatedAt: Date,
    tx?: DbExecutor,
  ) => Promise<boolean>;
  insertResetToken: (input: PasswordResetTokenInsertInput, tx?: DbExecutor) => Promise<void>;
  consumeValidResetToken: (
    tokenHash: string,
    now: Date,
    tx?: DbExecutor,
  ) => Promise<ConsumedResetToken | null>;
  revokeAllSessions: (userId: string, tx?: DbExecutor) => Promise<void>;
  hashPassword: (password: string) => Promise<string>;
  generateRawToken: () => string;
  recordAudit: (input: RecordAuditInput, tx?: DbExecutor) => Promise<void>;
  mailer: PasswordResetMailer;
  rateLimiter: RateLimiter;
  now: () => Date;
  resetTtlMinutes: number;
  appUrl: string;
}

function enforceRateLimit(
  limiter: RateLimiter,
  key: string,
  maxAttempts: number,
  windowMs: number,
  nowMs: number,
): void {
  const limit = limiter.consume(key, maxAttempts, windowMs, nowMs);
  if (!limit.allowed) {
    throw rateLimitedError(limit.retryAfterSeconds);
  }
}

async function deliverResetEmailBestEffort(
  deps: PasswordResetServiceDeps,
  user: ActiveUserEmailRecord,
  rawToken: string,
  meta: RequestMeta,
): Promise<void> {
  const baseUrl = deps.appUrl.replace(/\/+$/, "");
  const resetUrl = `${baseUrl}/reset-password?token=${encodeURIComponent(rawToken)}`;
  try {
    await deps.mailer.sendPasswordResetEmail({
      to: user.email,
      name: user.name,
      resetUrl,
      expiresMinutes: deps.resetTtlMinutes,
    });
  } catch (error) {
    console.error({
      event: "password_reset_email_failed",
      requestId: meta.requestId,
      userId: user.id,
      error,
    });
  }
}

export function createPasswordResetService(deps: PasswordResetServiceDeps): PasswordResetService {
  return {
    async forgotPassword(input, meta) {
      const now = deps.now();
      const nowMs = now.getTime();
      const ipKey = meta.ipAddress ?? "local";
      const normalizedEmail = input.email.trim().toLowerCase();

      enforceRateLimit(
        deps.rateLimiter,
        `forgot:ip:${ipKey}`,
        FORGOT_MAX_ATTEMPTS,
        FORGOT_WINDOW_MS,
        nowMs,
      );
      enforceRateLimit(
        deps.rateLimiter,
        `forgot:email:${normalizedEmail}`,
        FORGOT_MAX_ATTEMPTS,
        FORGOT_WINDOW_MS,
        nowMs,
      );

      const user = await deps.findActiveUserByEmail(normalizedEmail);
      if (!user) {
        return { message: FORGOT_ACCEPTED_MESSAGE };
      }

      const rawToken = deps.generateRawToken();
      const tokenHash = hashSessionToken(rawToken);
      const expiresAt = new Date(nowMs + deps.resetTtlMinutes * MS_PER_MINUTE);

      await deps.runInTransaction(async (tx) => {
        await deps.insertResetToken({ tokenHash, userId: user.id, expiresAt }, tx);
        await deps.recordAudit(
          {
            actorUserId: user.id,
            action: "auth.password_reset_requested",
            entityType: "user",
            entityId: user.id,
            metadata: { email: user.email },
            ipAddress: meta.ipAddress,
            userAgent: meta.userAgent,
          },
          tx,
        );
      });

      await deliverResetEmailBestEffort(deps, user, rawToken, meta);
      return { message: FORGOT_ACCEPTED_MESSAGE };
    },

    async resetPassword(input, meta) {
      const now = deps.now();
      const ipKey = meta.ipAddress ?? "local";

      enforceRateLimit(
        deps.rateLimiter,
        `reset:ip:${ipKey}`,
        RESET_MAX_ATTEMPTS,
        RESET_WINDOW_MS,
        now.getTime(),
      );

      const tokenHash = hashSessionToken(input.token);
      // Hash before opening the transaction so Argon2id does not hold DB locks.
      const passwordHash = await deps.hashPassword(input.newPassword);

      await deps.runInTransaction(async (tx) => {
        const consumed = await deps.consumeValidResetToken(tokenHash, now, tx);
        if (!consumed) {
          throw new DomainError(
            ERROR_CODES.INVALID_OR_EXPIRED_TOKEN,
            400,
            INVALID_RESET_TOKEN_MESSAGE,
          );
        }

        const updated = await deps.updateActiveUserPasswordHash(
          consumed.userId,
          passwordHash,
          now,
          tx,
        );
        if (!updated) {
          throw new DomainError(
            ERROR_CODES.INVALID_OR_EXPIRED_TOKEN,
            400,
            INVALID_RESET_TOKEN_MESSAGE,
          );
        }

        await deps.revokeAllSessions(consumed.userId, tx);
        await deps.recordAudit(
          {
            actorUserId: consumed.userId,
            action: "auth.password_reset_completed",
            entityType: "user",
            entityId: consumed.userId,
            ipAddress: meta.ipAddress,
            userAgent: meta.userAgent,
          },
          tx,
        );
      });

      return { message: RESET_SUCCESS_MESSAGE };
    },
  };
}

export const passwordResetService: PasswordResetService = createPasswordResetService({
  runInTransaction: (fn) => db.transaction((tx) => fn(tx)),
  findActiveUserByEmail,
  updateActiveUserPasswordHash,
  insertResetToken: insertPasswordResetToken,
  consumeValidResetToken: consumeValidPasswordResetToken,
  revokeAllSessions,
  hashPassword: (password) => Bun.password.hash(password, { algorithm: "argon2id" }),
  generateRawToken: generateSessionToken,
  recordAudit,
  mailer: smtpPasswordResetMailer,
  rateLimiter: defaultRateLimiter,
  now: () => new Date(),
  resetTtlMinutes: env.PASSWORD_RESET_TTL_MINUTES,
  appUrl: env.APP_URL,
});
