import { describe, expect, it } from "bun:test";
import { ERROR_CODES, type UserDto } from "@fasticket/shared";
import { Elysia } from "elysia";
import type { Actor } from "../../shared/auth";
import { buildErrorResponse } from "../../shared/error-handler";
import { createRequestId } from "../../shared/http";
import type { RecordAuditInput } from "../audit/service";
import type { UserInsertInput, UsersRepository, UserUpdateValues } from "./repository";
import { createUsersRoutes } from "./routes";
import { createUsersService } from "./service";

const ADMIN_ID = "11111111-1111-4111-8111-111111111111";
const USER_ID_1 = "22222222-2222-4222-8222-222222222222";
const DIV_BA_ID = "33333333-3333-4333-8333-333333333333";
const ROLE_USER_ID = "44444444-4444-4444-8444-444444444444";
const ROLE_HEAD_ID = "55555555-5555-4555-8555-555555555555";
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

function createUsersTestHarness() {
  const divisionsMap = new Map([[DIV_BA_ID, { id: DIV_BA_ID, name: "Business Analyst" }]]);
  const rolesMap = new Map([
    [ROLE_USER_ID, { id: ROLE_USER_ID, name: "User" }],
    [ROLE_HEAD_ID, { id: ROLE_HEAD_ID, name: "Head of Division" }],
  ]);

  const usersStore = new Map<string, StoredUser>();
  const ticketLinkedUserIds = new Set<string>();
  const revokedUserIds: string[] = [];
  const auditEvents: RecordAuditInput[] = [];
  let seq = 1;

  const toDto = (row: StoredUser): UserDto => ({
    id: row.id,
    username: row.username,
    name: row.name,
    email: row.email,
    division: divisionsMap.get(row.divisionId) ?? { id: row.divisionId, name: "Unknown" },
    role: rolesMap.get(row.roleId) ?? { id: row.roleId, name: "Unknown" },
    isActive: row.isActive,
    createdAt: row.createdAt.toISOString(),
    updatedAt: row.updatedAt.toISOString(),
  });

  const repository: UsersRepository = {
    async runInTransaction(fn) {
      return fn({} as never);
    },
    async listUsers(query) {
      let rows = [...usersStore.values()].filter((u) => u.deletedAt === null);
      if (query.q) {
        const needle = query.q.toLowerCase();
        rows = rows.filter(
          (u) =>
            u.username.toLowerCase().includes(needle) ||
            u.name.toLowerCase().includes(needle) ||
            u.email.toLowerCase().includes(needle),
        );
      }
      if (query.roleId) rows = rows.filter((u) => u.roleId === query.roleId);
      if (query.divisionId) rows = rows.filter((u) => u.divisionId === query.divisionId);
      if (query.isActive !== undefined) rows = rows.filter((u) => u.isActive === query.isActive);
      const start = (query.page - 1) * query.pageSize;
      return {
        items: rows.slice(start, start + query.pageSize).map(toDto),
        total: rows.length,
      };
    },
    async findUserById(id) {
      const row = usersStore.get(id);
      return row && row.deletedAt === null ? toDto(row) : null;
    },
    async existsActiveUsername(username, excludeUserId) {
      return [...usersStore.values()].some(
        (u) => u.deletedAt === null && u.username === username && u.id !== excludeUserId,
      );
    },
    async existsActiveEmail(email, excludeUserId) {
      return [...usersStore.values()].some(
        (u) => u.deletedAt === null && u.email === email && u.id !== excludeUserId,
      );
    },
    async findActiveRoleById(id) {
      return rolesMap.get(id) ?? null;
    },
    async findActiveRoleByName(name) {
      return [...rolesMap.values()].find((r) => r.name === name) ?? null;
    },
    async insertUser(input: UserInsertInput) {
      const id = `66666666-6666-4666-8666-${String(seq++).padStart(12, "0")}`;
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
    async updateUser(id: string, values: UserUpdateValues) {
      const row = usersStore.get(id);
      if (!row || row.deletedAt !== null) return;
      usersStore.set(id, { ...row, ...values });
    },
    async softDeleteUser(id: string, deletedAt: Date) {
      const row = usersStore.get(id);
      if (!row || row.deletedAt !== null) return;
      usersStore.set(id, { ...row, deletedAt, isActive: false, updatedAt: deletedAt });
    },
    async hasActiveUsersInDivision(divisionId: string) {
      return [...usersStore.values()].some(
        (u) => u.deletedAt === null && u.divisionId === divisionId,
      );
    },
  };

  const service = createUsersService({
    repository,
    findActiveDivisionById: async (id) => divisionsMap.get(id) ?? null,
    hasTicketsForUser: async (userId) => ticketLinkedUserIds.has(userId),
    revokeAllSessions: async (userId) => {
      revokedUserIds.push(userId);
    },
    recordAudit: async (event) => {
      auditEvents.push(event);
    },
    hashPassword: async (password) => `argon2id:${password}`,
  });

  const adminActor: Actor = {
    userId: ADMIN_ID,
    roleId: "99999999-9999-4999-8999-999999999999",
    roleName: "Admin",
    divisionId: DIV_BA_ID,
    permissions: new Set(["user.read", "user.create", "user.update", "user.delete"]),
  };

  const regularActor: Actor = {
    userId: USER_ID_1,
    roleId: ROLE_USER_ID,
    roleName: "User",
    divisionId: DIV_BA_ID,
    permissions: new Set(["ticket.read"]),
  };

  const testApp = new Elysia()
    .derive({ as: "global" }, ({ set }) => {
      const requestId = createRequestId();
      set.headers["x-request-id"] = requestId;
      return { requestId };
    })
    .onError({ as: "global" }, ({ code, error, set, requestId }) => {
      const mapped = buildErrorResponse(code, error, requestId ?? createRequestId());
      set.status = mapped.status;
      return mapped.body;
    })
    .use(
      createUsersRoutes(service, async (token) => {
        if (token === "admin-token") return adminActor;
        if (token === "user-token") return regularActor;
        return null;
      }),
    );

  return { testApp, usersStore, ticketLinkedUserIds, revokedUserIds, auditEvents };
}

function makeHeaders(token: string, includeOrigin = true): Record<string, string> {
  return {
    cookie: `ft_session=${token}`,
    "content-type": "application/json",
    ...(includeOrigin ? { origin: ALLOWED_ORIGIN } : {}),
  };
}

describe("US-01 User Management API", () => {
  it("lists active users with pagination and filters (AC-01.01)", async () => {
    const { testApp } = createUsersTestHarness();
    await testApp.handle(
      new Request("http://localhost/api/v1/users", {
        method: "POST",
        headers: makeHeaders("admin-token"),
        body: JSON.stringify({
          username: "abc123",
          name: "User Test",
          email: "abc123@example.com",
          password: "Password123",
          divisionId: DIV_BA_ID,
          roleId: ROLE_HEAD_ID,
        }),
      }),
    );

    const response = await testApp.handle(
      new Request("http://localhost/api/v1/users?q=abc123&page=1&pageSize=20", {
        headers: makeHeaders("admin-token", false),
      }),
    );
    expect(response.status).toBe(200);
    expect(response.headers.get("x-request-id")).toBeTruthy();
    const body = (await response.json()) as { data: UserDto[]; meta: { total: number } };
    expect(body.data).toHaveLength(1);
    expect(body.data[0]?.username).toBe("abc123");
    expect(body.data[0]?.division.name).toBe("Business Analyst");
    expect(body.data[0]?.role.name).toBe("Head of Division");
    expect(body.meta.total).toBe(1);
  });

  it("creates a user with explicit role and audits user.created (AC-01.02, AC-01.03)", async () => {
    const { testApp, auditEvents } = createUsersTestHarness();
    const response = await testApp.handle(
      new Request("http://localhost/api/v1/users", {
        method: "POST",
        headers: makeHeaders("admin-token"),
        body: JSON.stringify({
          username: "abc123",
          name: "User Test",
          email: "abc123@example.com",
          password: "Password123",
          divisionId: DIV_BA_ID,
          roleId: ROLE_HEAD_ID,
        }),
      }),
    );
    expect(response.status).toBe(201);
    const body = (await response.json()) as { data: Record<string, unknown> };
    expect(body.data.username).toBe("abc123");
    expect("passwordHash" in body.data).toBe(false);
    expect(auditEvents[0]?.action).toBe("user.created");
  });

  it("defaults role to User when roleId is omitted (AC-01.13)", async () => {
    const { testApp } = createUsersTestHarness();
    const response = await testApp.handle(
      new Request("http://localhost/api/v1/users", {
        method: "POST",
        headers: makeHeaders("admin-token"),
        body: JSON.stringify({
          username: "def123",
          name: "User Test",
          email: "def123@example.com",
          password: "Password123",
          divisionId: DIV_BA_ID,
        }),
      }),
    );
    expect(response.status).toBe(201);
    const body = (await response.json()) as { data: UserDto };
    expect(body.data.role.name).toBe("User");
  });

  it("rejects duplicate username with DUPLICATE_USERNAME (AC-01.11)", async () => {
    const { testApp } = createUsersTestHarness();
    const payload = {
      username: "xyz123",
      name: "User One",
      email: "xyz1@example.com",
      password: "Password123",
      divisionId: DIV_BA_ID,
    };
    await testApp.handle(
      new Request("http://localhost/api/v1/users", {
        method: "POST",
        headers: makeHeaders("admin-token"),
        body: JSON.stringify(payload),
      }),
    );

    const dup = await testApp.handle(
      new Request("http://localhost/api/v1/users", {
        method: "POST",
        headers: makeHeaders("admin-token"),
        body: JSON.stringify({ ...payload, email: "xyz2@example.com" }),
      }),
    );
    expect(dup.status).toBe(409);
    const body = (await dup.json()) as { error: { code: string; message: string } };
    expect(body.error.code).toBe(ERROR_CODES.DUPLICATE_USERNAME);
    expect(body.error.message).toBe("Username sudah terdaftar.");
  });

  it("rejects duplicate email with DUPLICATE_EMAIL (AC-01.16)", async () => {
    const { testApp } = createUsersTestHarness();
    await testApp.handle(
      new Request("http://localhost/api/v1/users", {
        method: "POST",
        headers: makeHeaders("admin-token"),
        body: JSON.stringify({
          username: "xyz123",
          name: "User One",
          email: "xyz123@example.com",
          password: "Password123",
          divisionId: DIV_BA_ID,
        }),
      }),
    );

    const dup = await testApp.handle(
      new Request("http://localhost/api/v1/users", {
        method: "POST",
        headers: makeHeaders("admin-token"),
        body: JSON.stringify({
          username: "other123",
          name: "User Two",
          email: "xyz123@example.com",
          password: "Password123",
          divisionId: DIV_BA_ID,
        }),
      }),
    );
    expect(dup.status).toBe(409);
    const body = (await dup.json()) as { error: { code: string; message: string } };
    expect(body.error.code).toBe(ERROR_CODES.DUPLICATE_EMAIL);
    expect(body.error.message).toBe("Email sudah terdaftar.");
  });

  it("returns VALIDATION_ERROR with field message when username is missing (AC-01.15)", async () => {
    const { testApp } = createUsersTestHarness();
    const response = await testApp.handle(
      new Request("http://localhost/api/v1/users", {
        method: "POST",
        headers: makeHeaders("admin-token"),
        body: JSON.stringify({
          name: "User Test",
          email: "ghi123@example.com",
          password: "Password123",
          divisionId: DIV_BA_ID,
        }),
      }),
    );
    expect(response.status).toBe(422);
    const body = (await response.json()) as {
      error: { code: string; fields?: Array<{ field: string; message: string }> };
    };
    expect(body.error.code).toBe(ERROR_CODES.VALIDATION_ERROR);
    expect(body.error.fields?.some((f) => f.field === "username")).toBe(true);
  });

  it("reads one user and updates profile while revoking sessions on role change (AC-01.05, AC-01.06)", async () => {
    const { testApp, revokedUserIds, auditEvents } = createUsersTestHarness();
    const createRes = await testApp.handle(
      new Request("http://localhost/api/v1/users", {
        method: "POST",
        headers: makeHeaders("admin-token"),
        body: JSON.stringify({
          username: "abc123",
          name: "User Test",
          email: "abc123@example.com",
          password: "Password123",
          divisionId: DIV_BA_ID,
        }),
      }),
    );
    const created = ((await createRes.json()) as { data: UserDto }).data;

    const getRes = await testApp.handle(
      new Request(`http://localhost/api/v1/users/${created.id}`, {
        headers: makeHeaders("admin-token", false),
      }),
    );
    expect(getRes.status).toBe(200);

    const patchRes = await testApp.handle(
      new Request(`http://localhost/api/v1/users/${created.id}`, {
        method: "PATCH",
        headers: makeHeaders("admin-token"),
        body: JSON.stringify({ name: "Test User", roleId: ROLE_HEAD_ID }),
      }),
    );
    expect(patchRes.status).toBe(200);
    const updated = ((await patchRes.json()) as { data: UserDto }).data;
    expect(updated.name).toBe("Test User");
    expect(updated.role.name).toBe("Head of Division");
    expect(revokedUserIds).toContain(created.id);
    expect(auditEvents.some((e) => e.action === "user.updated")).toBe(true);
  });

  it("soft-deletes a user without tickets and revokes sessions (AC-01.08, AC-01.09)", async () => {
    const { testApp, revokedUserIds, auditEvents } = createUsersTestHarness();
    const createRes = await testApp.handle(
      new Request("http://localhost/api/v1/users", {
        method: "POST",
        headers: makeHeaders("admin-token"),
        body: JSON.stringify({
          username: "abc123",
          name: "User Test",
          email: "abc123@example.com",
          password: "Password123",
          divisionId: DIV_BA_ID,
        }),
      }),
    );
    const created = ((await createRes.json()) as { data: UserDto }).data;

    const delRes = await testApp.handle(
      new Request(`http://localhost/api/v1/users/${created.id}`, {
        method: "DELETE",
        headers: makeHeaders("admin-token"),
      }),
    );
    expect(delRes.status).toBe(204);
    expect(revokedUserIds).toContain(created.id);
    expect(auditEvents.some((e) => e.action === "user.deleted")).toBe(true);

    const afterGet = await testApp.handle(
      new Request(`http://localhost/api/v1/users/${created.id}`, {
        headers: makeHeaders("admin-token", false),
      }),
    );
    expect(afterGet.status).toBe(404);
  });

  it("blocks Admin from deleting their own account (AC-01.12)", async () => {
    const { testApp } = createUsersTestHarness();
    const response = await testApp.handle(
      new Request(`http://localhost/api/v1/users/${ADMIN_ID}`, {
        method: "DELETE",
        headers: makeHeaders("admin-token"),
      }),
    );
    expect(response.status).toBe(409);
    const body = (await response.json()) as { error: { code: string } };
    expect(body.error.code).toBe(ERROR_CODES.SELF_DELETE_FORBIDDEN);
  });

  it("blocks deleting a user linked to tickets with USER_HAS_TICKETS (AC-01.14)", async () => {
    const { testApp, ticketLinkedUserIds } = createUsersTestHarness();
    const createRes = await testApp.handle(
      new Request("http://localhost/api/v1/users", {
        method: "POST",
        headers: makeHeaders("admin-token"),
        body: JSON.stringify({
          username: "xyz123",
          name: "Linked User",
          email: "xyz123@example.com",
          password: "Password123",
          divisionId: DIV_BA_ID,
        }),
      }),
    );
    const created = ((await createRes.json()) as { data: UserDto }).data;
    ticketLinkedUserIds.add(created.id);

    const response = await testApp.handle(
      new Request(`http://localhost/api/v1/users/${created.id}`, {
        method: "DELETE",
        headers: makeHeaders("admin-token"),
      }),
    );
    expect(response.status).toBe(409);
    const body = (await response.json()) as { error: { code: string; message: string } };
    expect(body.error.code).toBe(ERROR_CODES.USER_HAS_TICKETS);
    expect(body.error.message).toBe(
      "Pengguna tidak dapat dihapus karena masih terkait dengan tiket.",
    );
  });

  it("enforces authentication, permission guard, and CSRF origin checks (AC-01.01)", async () => {
    const { testApp } = createUsersTestHarness();

    const unauth = await testApp.handle(new Request("http://localhost/api/v1/users"));
    expect(unauth.status).toBe(401);

    const forbidden = await testApp.handle(
      new Request("http://localhost/api/v1/users", {
        headers: makeHeaders("user-token", false),
      }),
    );
    expect(forbidden.status).toBe(403);

    const csrfRejected = await testApp.handle(
      new Request("http://localhost/api/v1/users", {
        method: "POST",
        headers: makeHeaders("admin-token", false),
        body: JSON.stringify({
          username: "csrf123",
          name: "No Origin",
          email: "csrf@example.com",
          password: "Password123",
          divisionId: DIV_BA_ID,
        }),
      }),
    );
    expect(csrfRejected.status).toBe(403);
    const body = (await csrfRejected.json()) as { error: { code: string } };
    expect(body.error.code).toBe(ERROR_CODES.CSRF_REJECTED);
  });
});
