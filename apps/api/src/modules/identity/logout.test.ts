import { describe, expect, it } from "bun:test";
import { ERROR_CODES } from "@fasticket/shared";
import { Elysia } from "elysia";
import type { DbExecutor } from "../../shared/db/client";
import { buildErrorResponse } from "../../shared/error-handler";
import { createRequestId, SESSION_COOKIE_NAME } from "../../shared/http";
import type { RecordAuditInput } from "../audit/service";
import { createLoginService } from "./login-service";
import type { RegistrationService } from "./register-service";
import { createIdentityRoutes } from "./routes";
import { hashSessionToken } from "./service";

const USER_ID = "22222222-2222-4222-8222-222222222221";
const ORIGIN = "http://localhost:5173";

function createLogoutHarness() {
  const activeSessions = new Map<string, string>([[hashSessionToken("valid-token"), USER_ID]]);
  const auditEvents: RecordAuditInput[] = [];

  const loginService = createLoginService({
    runInTransaction: async (fn) => fn({} as DbExecutor),
    getCredentialByUsername: async () => null,
    getAuthMeByUserId: async (userId) =>
      userId === USER_ID
        ? {
            id: USER_ID,
            username: "hr.user",
            name: "HR User",
            email: "hr@example.com",
            division: { id: "33333333-3333-4333-8333-333333333331", name: "HR" },
            role: { id: "44444444-4444-4444-8444-444444444444", name: "User" },
            permissions: ["ticket.read"],
          }
        : null,
    verifyPassword: async () => false,
    generateRawToken: () => "unused",
    insertSession: async () => {},
    deleteSessionByTokenHash: async (tokenHash) => {
      activeSessions.delete(tokenHash);
    },
    resolveSessionUserId: async (rawToken) =>
      activeSessions.get(hashSessionToken(rawToken)) ?? null,
    recordAudit: async (event) => {
      auditEvents.push(event);
    },
    emitLoginEvent: async () => {},
    rateLimiter: { consume: () => ({ allowed: true, retryAfterSeconds: 0 }) },
    now: () => new Date("2026-12-09T01:00:00.000Z"),
  });

  const noopRegister: RegistrationService = {
    register: async () => {
      throw new Error("unused");
    },
    listDivisions: async () => [],
  };

  const app = new Elysia()
    .onError({ as: "global" }, ({ code, error, set }) => {
      const mapped = buildErrorResponse(code, error, createRequestId());
      set.status = mapped.status;
      return mapped.body;
    })
    .use(createIdentityRoutes(noopRegister, loginService));

  return { app, activeSessions, auditEvents };
}

describe("US-17 Logout API", () => {
  it("revokes session, clears ft_session cookie, audits auth.logged_out, and invalidates /auth/me (AC-17.01)", async () => {
    const { app, activeSessions, auditEvents } = createLogoutHarness();

    const res = await app.handle(
      new Request("http://localhost/api/v1/auth/logout", {
        method: "POST",
        headers: { cookie: `${SESSION_COOKIE_NAME}=valid-token`, origin: ORIGIN },
      }),
    );
    expect(res.status).toBe(204);
    expect(res.headers.get("set-cookie")).toContain(`${SESSION_COOKIE_NAME}=;`);
    expect(res.headers.get("set-cookie")).toContain("Max-Age=0");
    expect(activeSessions.size).toBe(0);
    expect(
      auditEvents.some((e) => e.action === "auth.logged_out" && e.actorUserId === USER_ID),
    ).toBe(true);

    const meAfter = await app.handle(
      new Request("http://localhost/api/v1/auth/me", {
        headers: { cookie: `${SESSION_COOKIE_NAME}=valid-token` },
      }),
    );
    expect(meAfter.status).toBe(401);
  });

  it("rejects unauthenticated logout with 401 and missing Origin with 403 CSRF_REJECTED (AC-17.01)", async () => {
    const { app } = createLogoutHarness();

    const unauth = await app.handle(
      new Request("http://localhost/api/v1/auth/logout", {
        method: "POST",
        headers: { origin: ORIGIN },
      }),
    );
    expect(unauth.status).toBe(401);
    expect(((await unauth.json()) as { error: { code: string } }).error.code).toBe(
      ERROR_CODES.UNAUTHENTICATED,
    );

    const noCsrf = await app.handle(
      new Request("http://localhost/api/v1/auth/logout", {
        method: "POST",
        headers: { cookie: `${SESSION_COOKIE_NAME}=valid-token` },
      }),
    );
    expect(noCsrf.status).toBe(403);
    expect(((await noCsrf.json()) as { error: { code: string } }).error.code).toBe(
      ERROR_CODES.CSRF_REJECTED,
    );
  });
});
