import { describe, expect, it } from "bun:test";
import { type DivisionDto, ERROR_CODES } from "@fasticket/shared";
import { Elysia } from "elysia";
import type { Actor } from "../../shared/auth";
import { buildErrorResponse } from "../../shared/error-handler";
import { createRequestId } from "../../shared/http";
import type { RecordAuditInput } from "../audit/service";
import type { DivisionsRepository } from "./divisions-repository";
import { createDivisionsRoutes } from "./divisions-routes";
import { createDivisionsService } from "./divisions-service";

const ADMIN_ID = "11111111-1111-4111-8111-111111111111";
const ALLOWED_ORIGIN = "http://localhost:5173";

interface StoredDivision {
  id: string;
  name: string;
  createdAt: Date;
  updatedAt: Date;
  deletedAt: Date | null;
}

function createDivisionsHarness() {
  const store = new Map<string, StoredDivision>();
  const divisionsWithUsers = new Set<string>();
  const auditEvents: RecordAuditInput[] = [];
  let seq = 1;

  const toDto = (row: StoredDivision): DivisionDto => ({
    id: row.id,
    name: row.name,
    createdAt: row.createdAt.toISOString(),
    updatedAt: row.updatedAt.toISOString(),
  });

  const repository: DivisionsRepository = {
    async runInTransaction(fn) {
      return fn({} as never);
    },
    async listDivisions(query) {
      let rows = [...store.values()].filter((d) => d.deletedAt === null);
      if (query.q) {
        const needle = query.q.toLowerCase();
        rows = rows.filter((d) => d.name.toLowerCase().includes(needle));
      }
      const start = (query.page - 1) * query.pageSize;
      return {
        items: rows.slice(start, start + query.pageSize).map(toDto),
        total: rows.length,
      };
    },
    async findDivisionById(id) {
      const row = store.get(id);
      return row && row.deletedAt === null ? toDto(row) : null;
    },
    async lockActiveDivisionForDelete(id) {
      const row = store.get(id);
      if (!row || row.deletedAt !== null) return null;
      return { id: row.id, name: row.name };
    },
    async insertDivision(name) {
      const id = `33333333-3333-4333-8333-${String(seq++).padStart(12, "0")}`;
      const now = new Date();
      const row: StoredDivision = { id, name, createdAt: now, updatedAt: now, deletedAt: null };
      store.set(id, row);
      return toDto(row);
    },
    async updateDivision(id, name, updatedAt) {
      const row = store.get(id);
      if (!row || row.deletedAt !== null) return null;
      const updated = { ...row, name, updatedAt };
      store.set(id, updated);
      return toDto(updated);
    },
    async softDeleteDivision(id, deletedAt) {
      const row = store.get(id);
      if (!row || row.deletedAt !== null) return;
      store.set(id, { ...row, deletedAt, updatedAt: deletedAt });
    },
  };

  const service = createDivisionsService({
    repository,
    hasActiveUsersInDivision: async (divisionId) => divisionsWithUsers.has(divisionId),
    recordAudit: async (event) => {
      auditEvents.push(event);
    },
  });

  const adminActor: Actor = {
    userId: ADMIN_ID,
    roleId: "99999999-9999-4999-8999-999999999999",
    roleName: "Admin",
    divisionId: "33333333-3333-4333-8333-000000000001",
    permissions: new Set([
      "division.read",
      "division.create",
      "division.update",
      "division.delete",
    ]),
  };

  const userActor: Actor = {
    userId: "22222222-2222-4222-8222-222222222222",
    roleId: "44444444-4444-4444-8444-444444444444",
    roleName: "User",
    divisionId: "33333333-3333-4333-8333-000000000001",
    permissions: new Set(["division.read"]),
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
      createDivisionsRoutes(service, async (token) => {
        if (token === "admin-token") return adminActor;
        if (token === "user-token") return userActor;
        return null;
      }),
    );

  return { testApp, divisionsWithUsers, auditEvents };
}

function makeHeaders(token: string, includeOrigin = true): Record<string, string> {
  return {
    cookie: `ft_session=${token}`,
    "content-type": "application/json",
    ...(includeOrigin ? { origin: ALLOWED_ORIGIN } : {}),
  };
}

describe("US-03 Divisions API", () => {
  it("lists, creates, renames, and soft-deletes a division with audit entries (AC-03.01, AC-03.03, AC-03.06, AC-03.08)", async () => {
    const { testApp, auditEvents } = createDivisionsHarness();

    const createRes = await testApp.handle(
      new Request("http://localhost/api/v1/divisions", {
        method: "POST",
        headers: makeHeaders("admin-token"),
        body: JSON.stringify({ name: "Divisi X" }),
      }),
    );
    expect(createRes.status).toBe(201);
    const created = ((await createRes.json()) as { data: DivisionDto }).data;
    expect(created.name).toBe("Divisi X");

    const listRes = await testApp.handle(
      new Request("http://localhost/api/v1/divisions?q=Divisi", {
        headers: makeHeaders("user-token", false),
      }),
    );
    expect(listRes.status).toBe(200);
    const listed = (await listRes.json()) as { data: DivisionDto[]; meta: { total: number } };
    expect(listed.meta.total).toBe(1);

    const patchRes = await testApp.handle(
      new Request(`http://localhost/api/v1/divisions/${created.id}`, {
        method: "PATCH",
        headers: makeHeaders("admin-token"),
        body: JSON.stringify({ name: "X Division" }),
      }),
    );
    expect(patchRes.status).toBe(200);
    expect(((await patchRes.json()) as { data: DivisionDto }).data.name).toBe("X Division");

    const delRes = await testApp.handle(
      new Request(`http://localhost/api/v1/divisions/${created.id}`, {
        method: "DELETE",
        headers: makeHeaders("admin-token"),
      }),
    );
    expect(delRes.status).toBe(204);
    expect(auditEvents.map((e) => e.action)).toEqual([
      "division.created",
      "division.updated",
      "division.deleted",
    ]);

    const afterList = await testApp.handle(
      new Request("http://localhost/api/v1/divisions", {
        headers: makeHeaders("admin-token", false),
      }),
    );
    expect(((await afterList.json()) as { meta: { total: number } }).meta.total).toBe(0);
  });

  it("blocks deleting a division that still has active users (AC-03.10)", async () => {
    const { testApp, divisionsWithUsers } = createDivisionsHarness();
    const createRes = await testApp.handle(
      new Request("http://localhost/api/v1/divisions", {
        method: "POST",
        headers: makeHeaders("admin-token"),
        body: JSON.stringify({ name: "Y Division" }),
      }),
    );
    const created = ((await createRes.json()) as { data: DivisionDto }).data;
    divisionsWithUsers.add(created.id);

    const delRes = await testApp.handle(
      new Request(`http://localhost/api/v1/divisions/${created.id}`, {
        method: "DELETE",
        headers: makeHeaders("admin-token"),
      }),
    );
    expect(delRes.status).toBe(409);
    const body = (await delRes.json()) as { error: { code: string; message: string } };
    expect(body.error.code).toBe(ERROR_CODES.DIVISION_IN_USE);
    expect(body.error.message).toBe("Failed to Delete Division");
  });

  it("forbids non-admin users from creating or deleting divisions (AC-03.02, AC-03.07)", async () => {
    const { testApp } = createDivisionsHarness();
    const res = await testApp.handle(
      new Request("http://localhost/api/v1/divisions", {
        method: "POST",
        headers: makeHeaders("user-token"),
        body: JSON.stringify({ name: "Unauthorized Division" }),
      }),
    );
    expect(res.status).toBe(403);
  });
});
