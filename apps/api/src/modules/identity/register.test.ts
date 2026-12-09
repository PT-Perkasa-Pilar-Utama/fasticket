import { describe, expect, it } from "bun:test";
import { ERROR_CODES, type UserDto } from "@fasticket/shared";
import { Elysia } from "elysia";
import { buildErrorResponse } from "../../shared/error-handler";
import { createRequestId } from "../../shared/http";
import { createMemoryRateLimiter } from "../../shared/rate-limit";
import type { RecordAuditInput } from "../audit/service";
import { createUserRegistrar } from "../users/registration";
import type { UserInsertInput, UsersRepository } from "../users/repository";
import { createRegistrationService } from "./register-service";
import { createIdentityRoutes } from "./routes";

const DIV_BA_ID = "33333333-3333-4333-8333-333333333333";
const ROLE_USER_ID = "44444444-4444-4444-8444-444444444444";
const ALLOWED_ORIGIN = "http://localhost:5173";

interface StoredUser {
  id: string;
  username: string;
  name: string;
  email: string;
  passwordHash: string;
  divisionId: string;
  roleId: string;
  isActive: boolean;
  createdAt: Date;
  updatedAt: Date;
  deletedAt: Date | null;
}

function createRegisterHarness() {
  const divisionsMap = new Map([[DIV_BA_ID, { id: DIV_BA_ID, name: "Business Analyst" }]]);
  const usersStore = new Map<string, StoredUser>();
  const auditEvents: RecordAuditInput[] = [];
  let seq = 1;

  const toDto = (row: StoredUser): UserDto => ({
    id: row.id,
    username: row.username,
    name: row.name,
    email: row.email,
    division: divisionsMap.get(row.divisionId) ?? { id: row.divisionId, name: "Unknown" },
    role: { id: ROLE_USER_ID, name: "User" },
    isActive: row.isActive,
    createdAt: row.createdAt.toISOString(),
    updatedAt: row.updatedAt.toISOString(),
  });

  const repository: UsersRepository = {
    async runInTransaction(fn) {
      return fn({} as never);
    },
    async listUsers() {
      return { items: [], total: 0 };
    },
    async findUserById(id) {
      const row = usersStore.get(id);
      return row && row.deletedAt === null ? toDto(row) : null;
    },
    async existsActiveUsername(username) {
      return [...usersStore.values()].some((u) => u.deletedAt === null && u.username === username);
    },
    async existsActiveEmail(email) {
      return [...usersStore.values()].some((u) => u.deletedAt === null && u.email === email);
    },
    async findActiveRoleById() {
      return null;
    },
    async findActiveRoleByName(name) {
      return name === "User" ? { id: ROLE_USER_ID, name: "User" } : null;
    },
    async insertUser(input: UserInsertInput) {
      const id = `77777777-7777-4777-8777-${String(seq++).padStart(12, "0")}`;
      const now = new Date();
      usersStore.set(id, {
        id,
        ...input,
        isActive: true,
        createdAt: now,
        updatedAt: now,
        deletedAt: null,
      });
      return id;
    },
    async updateUser() {},
    async softDeleteUser() {},
    async hasActiveUsersInDivision() {
      return false;
    },
  };

  const registerUser = createUserRegistrar({
    repository,
    findActiveDivisionById: async (id) => divisionsMap.get(id) ?? null,
    recordAudit: async (event) => {
      auditEvents.push(event);
    },
    hashPassword: async (password) => `argon2id:${password}`,
  });

  const service = createRegistrationService({
    registerUser,
    listActiveDivisionOptions: async () => [...divisionsMap.values()],
    rateLimiter: createMemoryRateLimiter(),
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
    .use(createIdentityRoutes(service));

  return { testApp, auditEvents };
}

function reqHeaders(includeOrigin = true): Record<string, string> {
  return {
    "content-type": "application/json",
    ...(includeOrigin ? { origin: ALLOWED_ORIGIN } : {}),
  };
}

describe("US-06 Registration API", () => {
  it("registers a new user with default User role, no session cookie, and audits user.created (AC-06.02, AC-06.03)", async () => {
    const { testApp, auditEvents } = createRegisterHarness();
    const res = await testApp.handle(
      new Request("http://localhost/api/v1/auth/register", {
        method: "POST",
        headers: reqHeaders(),
        body: JSON.stringify({
          name: "Budi Budiman",
          username: "budi123",
          email: "budi123@example.com",
          password: "Password123",
          divisionId: DIV_BA_ID,
        }),
      }),
    );

    expect(res.status).toBe(201);
    expect(res.headers.get("set-cookie")).toBeNull();
    const body = (await res.json()) as { data: UserDto };
    expect(body.data.username).toBe("budi123");
    expect(body.data.role.name).toBe("User");
    expect(body.data.division.name).toBe("Business Analyst");
    expect(auditEvents[0]?.action).toBe("user.created");
  });

  it("returns VALIDATION_ERROR with Please select your division when divisionId is missing (AC-06.04)", async () => {
    const { testApp } = createRegisterHarness();
    const res = await testApp.handle(
      new Request("http://localhost/api/v1/auth/register", {
        method: "POST",
        headers: reqHeaders(),
        body: JSON.stringify({
          name: "Budi Budiman",
          username: "budi123",
          email: "budi123@example.com",
          password: "Password123",
        }),
      }),
    );

    expect(res.status).toBe(422);
    const body = (await res.json()) as {
      error: { code: string; fields?: Array<{ field: string; message: string }> };
    };
    expect(body.error.code).toBe(ERROR_CODES.VALIDATION_ERROR);
    expect(body.error.fields?.[0]?.message).toBe("Please select your division");
  });

  it("rejects duplicate username with verbatim AC message (AC-06.05)", async () => {
    const { testApp } = createRegisterHarness();
    await testApp.handle(
      new Request("http://localhost/api/v1/auth/register", {
        method: "POST",
        headers: reqHeaders(),
        body: JSON.stringify({
          name: "Budi Budiman",
          username: "budi123",
          email: "budi123@example.com",
          password: "Password123",
          divisionId: DIV_BA_ID,
        }),
      }),
    );

    const dup = await testApp.handle(
      new Request("http://localhost/api/v1/auth/register", {
        method: "POST",
        headers: reqHeaders(),
        body: JSON.stringify({
          name: "Budi Sudiman",
          username: "budi123",
          email: "budi456@example.com",
          password: "Password123",
          divisionId: DIV_BA_ID,
        }),
      }),
    );
    expect(dup.status).toBe(409);
    const body = (await dup.json()) as { error: { code: string; message: string } };
    expect(body.error.code).toBe(ERROR_CODES.DUPLICATE_USERNAME);
    expect(body.error.message).toBe("Username already existed. Please Input Different Username");
  });

  it("rejects duplicate email with verbatim AC message (AC-06.06)", async () => {
    const { testApp } = createRegisterHarness();
    await testApp.handle(
      new Request("http://localhost/api/v1/auth/register", {
        method: "POST",
        headers: reqHeaders(),
        body: JSON.stringify({
          name: "Budi Budiman",
          username: "budi123",
          email: "budi123@example.com",
          password: "Password123",
          divisionId: DIV_BA_ID,
        }),
      }),
    );

    const dup = await testApp.handle(
      new Request("http://localhost/api/v1/auth/register", {
        method: "POST",
        headers: reqHeaders(),
        body: JSON.stringify({
          name: "Budi Sudiman",
          username: "budi456",
          email: "budi123@example.com",
          password: "Password123",
          divisionId: DIV_BA_ID,
        }),
      }),
    );
    expect(dup.status).toBe(409);
    const body = (await dup.json()) as { error: { code: string; message: string } };
    expect(body.error.code).toBe(ERROR_CODES.DUPLICATE_EMAIL);
    expect(body.error.message).toBe("Email already existed. Please Input Different Email");
  });

  it("enforces rate limit of 5 registrations per hour per IP (AC-06.02)", async () => {
    const { testApp } = createRegisterHarness();
    for (let i = 1; i <= 5; i++) {
      const ok = await testApp.handle(
        new Request("http://localhost/api/v1/auth/register", {
          method: "POST",
          headers: reqHeaders(),
          body: JSON.stringify({
            name: `User ${i}`,
            username: `user0${i}`,
            email: `user0${i}@example.com`,
            password: "Password123",
            divisionId: DIV_BA_ID,
          }),
        }),
      );
      expect(ok.status).toBe(201);
    }

    const blocked = await testApp.handle(
      new Request("http://localhost/api/v1/auth/register", {
        method: "POST",
        headers: reqHeaders(),
        body: JSON.stringify({
          name: "User 6",
          username: "user06",
          email: "user06@example.com",
          password: "Password123",
          divisionId: DIV_BA_ID,
        }),
      }),
    );
    expect(blocked.status).toBe(429);
    expect(blocked.headers.get("retry-after")).toBeTruthy();
    const body = (await blocked.json()) as { error: { code: string } };
    expect(body.error.code).toBe(ERROR_CODES.RATE_LIMITED);
  });
});
