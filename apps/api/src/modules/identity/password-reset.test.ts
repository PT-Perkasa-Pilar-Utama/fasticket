import { describe, expect, it } from "bun:test";
import { ERROR_CODES } from "@fasticket/shared";
import { FORGOT_ACCEPTED_MESSAGE, RESET_SUCCESS_MESSAGE } from "./password-reset-service";
import {
  buildPasswordResetHarness,
  postAuthJson,
  RESET_USER_ID,
} from "./password-reset-test-harness";
import { hashSessionToken } from "./service";

describe("POST /api/v1/auth/forgot-password & /reset-password (US-24)", () => {
  it("returns 202, stores hashed token, audits, and sends reset email for registered email (AC-24.02)", async () => {
    const harness = buildPasswordResetHarness();
    const res = await harness.app.handle(
      postAuthJson("/api/v1/auth/forgot-password", { email: "budi@fasticket.local" }),
    );
    expect(res.status).toBe(202);
    expect(await res.json()).toEqual({ data: { message: FORGOT_ACCEPTED_MESSAGE } });
    expect(harness.tokens).toHaveLength(1);
    expect(harness.tokens[0]?.tokenHash).toBe(hashSessionToken("raw-reset-token-32bytes-mock"));
    expect(harness.sentEmails).toHaveLength(1);
    expect(harness.sentEmails[0]?.resetUrl).toBe(
      "http://localhost:5173/reset-password?token=raw-reset-token-32bytes-mock",
    );
    expect(harness.audits.map((a) => a.action)).toEqual(["auth.password_reset_requested"]);
  });

  it("returns identical 202 without issuing token or email for unregistered email (AC-24.03)", async () => {
    const harness = buildPasswordResetHarness();
    const res = await harness.app.handle(
      postAuthJson("/api/v1/auth/forgot-password", { email: "unknown@fasticket.local" }),
    );
    expect(res.status).toBe(202);
    expect(await res.json()).toEqual({ data: { message: FORGOT_ACCEPTED_MESSAGE } });
    expect(harness.tokens).toHaveLength(0);
    expect(harness.sentEmails).toHaveLength(0);
    expect(harness.audits).toHaveLength(0);
  });

  it("rejects invalid email format with 422 VALIDATION_ERROR (AC-24.04)", async () => {
    const harness = buildPasswordResetHarness();
    const res = await harness.app.handle(
      postAuthJson("/api/v1/auth/forgot-password", { email: "not-an-email" }),
    );
    expect(res.status).toBe(422);
    expect(((await res.json()) as { error: { code: string } }).error.code).toBe(
      ERROR_CODES.VALIDATION_ERROR,
    );
  });

  it("resets password, revokes prior sessions, and audits completion (AC-24.06)", async () => {
    const harness = buildPasswordResetHarness();
    await harness.app.handle(
      postAuthJson("/api/v1/auth/forgot-password", { email: "budi@fasticket.local" }),
    );
    const resOk = await harness.app.handle(
      postAuthJson("/api/v1/auth/reset-password", {
        token: "raw-reset-token-32bytes-mock",
        newPassword: "NewStrongPassword123",
      }),
    );
    expect(resOk.status).toBe(200);
    expect(await resOk.json()).toEqual({ data: { message: RESET_SUCCESS_MESSAGE } });
    expect(harness.getUpdatedHash()).toBe("hashed:NewStrongPassword123");
    expect(harness.revokedUserIds).toEqual([RESET_USER_ID]);
    expect(harness.audits.map((a) => a.action)).toEqual([
      "auth.password_reset_requested",
      "auth.password_reset_completed",
    ]);
  });

  it("rejects replayed reset token with 422 INVALID_OR_EXPIRED_TOKEN (AC-24.09)", async () => {
    const harness = buildPasswordResetHarness();
    await harness.app.handle(
      postAuthJson("/api/v1/auth/forgot-password", { email: "budi@fasticket.local" }),
    );
    await harness.app.handle(
      postAuthJson("/api/v1/auth/reset-password", {
        token: "raw-reset-token-32bytes-mock",
        newPassword: "NewStrongPassword123",
      }),
    );
    const resReplay = await harness.app.handle(
      postAuthJson("/api/v1/auth/reset-password", {
        token: "raw-reset-token-32bytes-mock",
        newPassword: "AnotherPassword456",
      }),
    );
    expect(resReplay.status).toBe(422);
    expect(((await resReplay.json()) as { error: { code: string } }).error.code).toBe(
      ERROR_CODES.INVALID_OR_EXPIRED_TOKEN,
    );
  });

  it("rejects login with the old password after reset and accepts the new password (AC-24.08)", async () => {
    const harness = buildPasswordResetHarness();
    await harness.app.handle(
      postAuthJson("/api/v1/auth/forgot-password", { email: "budi@fasticket.local" }),
    );
    const resetRes = await harness.app.handle(
      postAuthJson("/api/v1/auth/reset-password", {
        token: "raw-reset-token-32bytes-mock",
        newPassword: "NewStrongPassword123",
      }),
    );
    expect(resetRes.status).toBe(200);

    const oldLogin = await harness.app.handle(
      postAuthJson("/api/v1/auth/login", { username: "budi", password: "OldPassword123" }),
    );
    expect(oldLogin.status).toBe(401);
    expect(((await oldLogin.json()) as { error: { code: string } }).error.code).toBe(
      ERROR_CODES.INVALID_CREDENTIALS,
    );

    const newLogin = await harness.app.handle(
      postAuthJson("/api/v1/auth/login", { username: "budi", password: "NewStrongPassword123" }),
    );
    expect(newLogin.status).toBe(200);
  });

  it("rejects expired reset token with 422 INVALID_OR_EXPIRED_TOKEN (AC-24.09)", async () => {
    const harness = buildPasswordResetHarness();
    await harness.app.handle(
      postAuthJson("/api/v1/auth/forgot-password", { email: "budi@fasticket.local" }),
    );
    harness.advanceMinutes(31);
    const resExpired = await harness.app.handle(
      postAuthJson("/api/v1/auth/reset-password", {
        token: "raw-reset-token-32bytes-mock",
        newPassword: "NewStrongPassword123",
      }),
    );
    expect(resExpired.status).toBe(422);
    expect(((await resExpired.json()) as { error: { code: string } }).error.code).toBe(
      ERROR_CODES.INVALID_OR_EXPIRED_TOKEN,
    );
  });

  it("rejects empty, missing, or short reset-password fields with 422 VALIDATION_ERROR (AC-24.10)", async () => {
    const harness = buildPasswordResetHarness();
    const invalidPayloads: unknown[] = [
      { token: "some-token" },
      { newPassword: "NewStrongPassword123" },
      { token: "", newPassword: "" },
      { token: "some-token", newPassword: "short" },
    ];
    for (const payload of invalidPayloads) {
      const res = await harness.app.handle(postAuthJson("/api/v1/auth/reset-password", payload));
      expect(res.status).toBe(422);
      expect(((await res.json()) as { error: { code: string } }).error.code).toBe(
        ERROR_CODES.VALIDATION_ERROR,
      );
    }
  });

  it("enforces SEC-38 per-IP limit of 3 requests per 15 minutes with Retry-After", async () => {
    const harness = buildPasswordResetHarness();
    for (let i = 1; i <= 3; i += 1) {
      const res = await harness.app.handle(
        postAuthJson("/api/v1/auth/forgot-password", { email: `user${i}@fasticket.local` }),
      );
      expect(res.status).toBe(202);
    }
    const blocked = await harness.app.handle(
      postAuthJson("/api/v1/auth/forgot-password", { email: "user4@fasticket.local" }),
    );
    expect(blocked.status).toBe(429);
    expect(blocked.headers.get("retry-after")).toBeTruthy();
    expect(((await blocked.json()) as { error: { code: string } }).error.code).toBe(
      ERROR_CODES.RATE_LIMITED,
    );
  });

  it("enforces SEC-38 per-email limit of 3 requests per 15 minutes across distinct IPs", async () => {
    const harness = buildPasswordResetHarness();
    for (let i = 1; i <= 3; i += 1) {
      await harness.resetService.forgotPassword(
        { email: "budi@fasticket.local" },
        { requestId: `r-${i}`, ipAddress: `10.0.0.${i}`, userAgent: "test" },
      );
    }
    await expect(
      harness.resetService.forgotPassword(
        { email: "budi@fasticket.local" },
        { requestId: "r-4", ipAddress: "10.0.0.4", userAgent: "test" },
      ),
    ).rejects.toMatchObject({ code: ERROR_CODES.RATE_LIMITED, status: 429 });
  });
});
