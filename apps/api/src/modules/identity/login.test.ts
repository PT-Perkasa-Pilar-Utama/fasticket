import { describe, expect, it } from "bun:test";
import { type AuthMeDto, ERROR_CODES, type UserDto } from "@fasticket/shared";
import { Elysia } from "elysia";
import { buildErrorResponse } from "../../shared/error-handler";
import { createRequestId } from "../../shared/http";
import { createMemoryRateLimiter } from "../../shared/rate-limit";
import type { RecordAuditInput } from "../audit/service";
import type { UserCredentialRecord } from "../users/credentials";
import { createLoginService } from "./login-service";
import { registrationService } from "./register-service";
import { createIdentityRoutes } from "./routes";
import { hashSessionToken } from "./service";

const USER_ID = "22222222-2222-4222-8222-222222222222";
const DIV_ID = "33333333-3333-4333-8333-333333333333";
const ROLE_ID = "44444444-4444-4444-8444-444444444444";
const ALLOWED_ORIGIN = "http://localhost:5173";

function createLoginHarness() {
  const sessionsMap = new Map<string, { userId: string; expiresAt: Date }>();
  const auditEvents: RecordAuditInput[] = [];
  let tokenSeq = 1;

  const userDto: UserDto = {
    id: USER_ID,
    username: "budi123",
    name: "Budi Budiman",
    email: "budi123@example.com",
    division: { id: DIV_ID, name: "Business Analyst" },
    role: { id: ROLE_ID, name: "User" },
    isActive: true,
    createdAt: "2026-02-01T00:00:00.000Z",
    updatedAt: "2026-02-01T00:00:00.000Z",
  };

  const credential: UserCredentialRecord = {
    user: userDto,
    passwordHash: "hash:Password123",
    permissions: ["ticket.create", "ticket.read", "ticket.update"],
  };

  const service = createLoginService({
    runInTransaction: (fn) => fn({} as never),
    getCredentialByUsername: async (username) => (username === "budi123" ? credential : null),
    getAuthMeByUserId: async (userId) =>
      userId === USER_ID
        ? {
            id: userDto.id,
            username: userDto.username,
            name: userDto.name,
            email: userDto.email,
            role: userDto.role,
            division: userDto.division,
            permissions: credential.permissions,
          }
        : null,
    verifyPassword: async (password, hash) => hash === `hash:${password}`,
    generateRawToken: () => `raw_session_token_${tokenSeq++}`,
    insertSession: async (input) => {
      sessionsMap.set(input.tokenHash, { userId: input.userId, expiresAt: input.expiresAt });
    },
    deleteSessionByTokenHash: async (tokenHash) => {
      sessionsMap.delete(tokenHash);
    },
    resolveSessionUserId: async (rawToken, now = new Date()) => {
      const row = sessionsMap.get(hashSessionToken(rawToken));
      return row && row.expiresAt > now ? row.userId : null;
    },
    recordAudit: async (event) => {
      auditEvents.push(event);
    },
    emitLoginEvent: async () => {},
    rateLimiter: createMemoryRateLimiter(),
    now: () => new Date("2026-02-05T08:00:00.000Z"),
  });

  const testApp = new Elysia()
    .derive({ as: "global" }, ({ set }) => {
      const requestId = createRequestId();
      set.headers["x-request-id"] = requestId;
      return { requestId };
    })
    .onError({ as: "global" }, ({ code, error, set, requestId }) => {
      const mapped = buildErrorResponse(code, error, requestId ?? createRequestId());
      if (mapped.retryAfterSeconds !== undefined) {
        set.headers["retry-after"] = String(mapped.retryAfterSeconds);
      }
      set.status = mapped.status;
      return mapped.body;
    })
    .use(createIdentityRoutes(registrationService, service));

  return { testApp, sessionsMap, auditEvents };
}

function loginHeaders(cookie?: string): Record<string, string> {
  return {
    "content-type": "application/json",
    origin: ALLOWED_ORIGIN,
    ...(cookie ? { cookie } : {}),
  };
}

describe("US-07 Login and Session API", () => {
  it("authenticates valid credentials, sets persistent HttpOnly cookie, and returns /auth/me (AC-07.01, AC-07.02)", async () => {
    const { testApp, sessionsMap, auditEvents } = createLoginHarness();

    const loginRes = await testApp.handle(
      new Request("http://localhost/api/v1/auth/login", {
        method: "POST",
        headers: loginHeaders(),
        body: JSON.stringify({ username: "budi123", password: "Password123" }),
      }),
    );

    expect(loginRes.status).toBe(200);
    const setCookie = loginRes.headers.get("set-cookie") ?? "";
    expect(setCookie).toContain("ft_session=raw_session_token_1");
    expect(setCookie).toContain("HttpOnly");
    expect(setCookie).toContain("SameSite=Lax");
    expect(setCookie).toContain("Max-Age=604800");
    expect(sessionsMap.has(hashSessionToken("raw_session_token_1"))).toBe(true);
    expect(auditEvents[0]?.action).toBe("auth.login_succeeded");

    const loginBody = (await loginRes.json()) as {
      data: { user: UserDto; permissions: string[] };
    };
    expect(loginBody.data.user.username).toBe("budi123");
    expect(loginBody.data.permissions).toContain("ticket.read");

    const meRes = await testApp.handle(
      new Request("http://localhost/api/v1/auth/me", {
        headers: { cookie: "ft_session=raw_session_token_1" },
      }),
    );
    expect(meRes.status).toBe(200);
    const meBody = (await meRes.json()) as { data: AuthMeDto };
    expect(meBody.data.username).toBe("budi123");
    expect(meBody.data.name).toBe("Budi Budiman");
  });

  it("rotates session token and deletes previous session on re-login (AC-07.01)", async () => {
    const { testApp, sessionsMap } = createLoginHarness();

    await testApp.handle(
      new Request("http://localhost/api/v1/auth/login", {
        method: "POST",
        headers: loginHeaders(),
        body: JSON.stringify({ username: "budi123", password: "Password123" }),
      }),
    );

    const second = await testApp.handle(
      new Request("http://localhost/api/v1/auth/login", {
        method: "POST",
        headers: loginHeaders("ft_session=raw_session_token_1"),
        body: JSON.stringify({ username: "budi123", password: "Password123" }),
      }),
    );

    expect(second.status).toBe(200);
    expect(sessionsMap.has(hashSessionToken("raw_session_token_1"))).toBe(false);
    expect(sessionsMap.has(hashSessionToken("raw_session_token_2"))).toBe(true);
  });

  it("returns identical INVALID_CREDENTIALS for wrong password and unknown username (AC-07.03)", async () => {
    const { testApp, auditEvents } = createLoginHarness();

    const wrongPass = await testApp.handle(
      new Request("http://localhost/api/v1/auth/login", {
        method: "POST",
        headers: loginHeaders(),
        body: JSON.stringify({ username: "budi123", password: "password321" }),
      }),
    );
    expect(wrongPass.status).toBe(401);
    const wrongPassBody = (await wrongPass.json()) as { error: { code: string; message: string } };
    expect(wrongPassBody.error.code).toBe(ERROR_CODES.INVALID_CREDENTIALS);
    expect(wrongPassBody.error.message).toBe("Incorrect Username or Password");

    const unknownUser = await testApp.handle(
      new Request("http://localhost/api/v1/auth/login", {
        method: "POST",
        headers: loginHeaders(),
        body: JSON.stringify({ username: "nobody", password: "Password123" }),
      }),
    );
    expect(unknownUser.status).toBe(401);
    const unknownBody = (await unknownUser.json()) as { error: { code: string; message: string } };
    expect(unknownBody.error.code).toBe(ERROR_CODES.INVALID_CREDENTIALS);
    expect(unknownBody.error.message).toBe("Incorrect Username or Password");
    expect(auditEvents.filter((e) => e.action === "auth.login_failed")).toHaveLength(2);
  });

  it("returns 401 UNAUTHENTICATED from /auth/me when unauthenticated (AC-07.04)", async () => {
    const { testApp } = createLoginHarness();

    const res = await testApp.handle(new Request("http://localhost/api/v1/auth/me"));
    expect(res.status).toBe(401);
    const body = (await res.json()) as { error: { code: string } };
    expect(body.error.code).toBe(ERROR_CODES.UNAUTHENTICATED);
  });

  it("enforces login rate limit of 10 attempts per 15 minutes (AC-07.03)", async () => {
    const { testApp } = createLoginHarness();

    for (let i = 0; i < 10; i++) {
      const attempt = await testApp.handle(
        new Request("http://localhost/api/v1/auth/login", {
          method: "POST",
          headers: loginHeaders(),
          body: JSON.stringify({ username: "budi123", password: "wrong" }),
        }),
      );
      expect(attempt.status).toBe(401);
    }

    const blocked = await testApp.handle(
      new Request("http://localhost/api/v1/auth/login", {
        method: "POST",
        headers: loginHeaders(),
        body: JSON.stringify({ username: "budi123", password: "Password123" }),
      }),
    );
    expect(blocked.status).toBe(429);
    expect(blocked.headers.get("retry-after")).toBeTruthy();
  });
});
