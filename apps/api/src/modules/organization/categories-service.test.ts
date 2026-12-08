import { describe, expect, it } from "bun:test";
import { type CategoryDto, ERROR_CODES } from "@fasticket/shared";
import { Elysia } from "elysia";
import type { Actor } from "../../shared/auth";
import { buildErrorResponse } from "../../shared/error-handler";
import { createRequestId } from "../../shared/http";
import type { RecordAuditInput } from "../audit/service";
import type { CategoriesRepository } from "./categories-repository";
import { createCategoriesRoutes } from "./categories-routes";
import { createCategoriesService } from "./categories-service";

const ADMIN_ID = "11111111-1111-4111-8111-111111111111";
const ALLOWED_ORIGIN = "http://localhost:5173";

interface StoredCategory {
  id: string;
  name: string;
  createdAt: Date;
  updatedAt: Date;
  deletedAt: Date | null;
}

function createCategoriesHarness() {
  const store = new Map<string, StoredCategory>();
  const activeTicketCategoryIds = new Set<string>();
  const auditEvents: RecordAuditInput[] = [];
  let seq = 1;

  const toDto = (row: StoredCategory): CategoryDto => ({
    id: row.id,
    name: row.name,
    createdAt: row.createdAt.toISOString(),
    updatedAt: row.updatedAt.toISOString(),
  });

  const repository: CategoriesRepository = {
    async runInTransaction(fn) {
      return fn({} as never);
    },
    async listCategories(query) {
      let rows = [...store.values()].filter((c) => c.deletedAt === null);
      if (query.q) {
        const needle = query.q.toLowerCase();
        rows = rows.filter((c) => c.name.toLowerCase().includes(needle));
      }
      const start = (query.page - 1) * query.pageSize;
      return {
        items: rows.slice(start, start + query.pageSize).map(toDto),
        total: rows.length,
      };
    },
    async findCategoryById(id) {
      const row = store.get(id);
      return row && row.deletedAt === null ? toDto(row) : null;
    },
    async lockActiveCategoryForDelete(id) {
      const row = store.get(id);
      if (!row || row.deletedAt !== null) return null;
      return { id: row.id, name: row.name };
    },
    async insertCategory(name) {
      const id = `44444444-4444-4444-8444-${String(seq++).padStart(12, "0")}`;
      const now = new Date();
      const row: StoredCategory = { id, name, createdAt: now, updatedAt: now, deletedAt: null };
      store.set(id, row);
      return toDto(row);
    },
    async updateCategory(id, name, updatedAt) {
      const row = store.get(id);
      if (!row || row.deletedAt !== null) return null;
      const updated = { ...row, name, updatedAt };
      store.set(id, updated);
      return toDto(updated);
    },
    async softDeleteCategory(id, deletedAt) {
      const row = store.get(id);
      if (!row || row.deletedAt !== null) return;
      store.set(id, { ...row, deletedAt, updatedAt: deletedAt });
    },
  };

  const service = createCategoriesService({
    repository,
    hasActiveTicketsForCategory: async (categoryId) => activeTicketCategoryIds.has(categoryId),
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
      "category.read",
      "category.create",
      "category.update",
      "category.delete",
    ]),
  };

  const userActor: Actor = {
    userId: "22222222-2222-4222-8222-222222222222",
    roleId: "44444444-4444-4444-8444-444444444444",
    roleName: "User",
    divisionId: "33333333-3333-4333-8333-000000000001",
    permissions: new Set(["category.read"]),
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
      createCategoriesRoutes(service, async (token) => {
        if (token === "admin-token") return adminActor;
        if (token === "user-token") return userActor;
        return null;
      }),
    );

  return { testApp, activeTicketCategoryIds, auditEvents };
}

function makeHeaders(token: string, includeOrigin = true): Record<string, string> {
  return {
    cookie: `ft_session=${token}`,
    "content-type": "application/json",
    ...(includeOrigin ? { origin: ALLOWED_ORIGIN } : {}),
  };
}

describe("US-05 Categories API", () => {
  it("lists, creates, renames, and soft-deletes a category with audit entries (AC-05.01, AC-05.03, AC-05.06, AC-05.08)", async () => {
    const { testApp, auditEvents } = createCategoriesHarness();

    const createRes = await testApp.handle(
      new Request("http://localhost/api/v1/categories", {
        method: "POST",
        headers: makeHeaders("admin-token"),
        body: JSON.stringify({ name: "Server Issue" }),
      }),
    );
    expect(createRes.status).toBe(201);
    const created = ((await createRes.json()) as { data: CategoryDto }).data;
    expect(created.name).toBe("Server Issue");

    const listRes = await testApp.handle(
      new Request("http://localhost/api/v1/categories?q=Server", {
        headers: makeHeaders("user-token", false),
      }),
    );
    expect(listRes.status).toBe(200);
    expect(((await listRes.json()) as { meta: { total: number } }).meta.total).toBe(1);

    const patchRes = await testApp.handle(
      new Request(`http://localhost/api/v1/categories/${created.id}`, {
        method: "PATCH",
        headers: makeHeaders("admin-token"),
        body: JSON.stringify({ name: "Issue X" }),
      }),
    );
    expect(patchRes.status).toBe(200);
    expect(((await patchRes.json()) as { data: CategoryDto }).data.name).toBe("Issue X");

    const delRes = await testApp.handle(
      new Request(`http://localhost/api/v1/categories/${created.id}`, {
        method: "DELETE",
        headers: makeHeaders("admin-token"),
      }),
    );
    expect(delRes.status).toBe(204);
    expect(auditEvents.map((e) => e.action)).toEqual([
      "category.created",
      "category.updated",
      "category.deleted",
    ]);
  });

  it("blocks deleting a category with active tickets (AC-05.10)", async () => {
    const { testApp, activeTicketCategoryIds } = createCategoriesHarness();
    const createRes = await testApp.handle(
      new Request("http://localhost/api/v1/categories", {
        method: "POST",
        headers: makeHeaders("admin-token"),
        body: JSON.stringify({ name: "New Email Creation" }),
      }),
    );
    const created = ((await createRes.json()) as { data: CategoryDto }).data;
    activeTicketCategoryIds.add(created.id);

    const delRes = await testApp.handle(
      new Request(`http://localhost/api/v1/categories/${created.id}`, {
        method: "DELETE",
        headers: makeHeaders("admin-token"),
      }),
    );
    expect(delRes.status).toBe(409);
    const body = (await delRes.json()) as { error: { code: string; message: string } };
    expect(body.error.code).toBe(ERROR_CODES.CATEGORY_HAS_ACTIVE_TICKETS);
    expect(body.error.message).toBe("This Category still has Active Ticket");
  });

  it("forbids non-admin users from creating categories (AC-05.02)", async () => {
    const { testApp } = createCategoriesHarness();
    const res = await testApp.handle(
      new Request("http://localhost/api/v1/categories", {
        method: "POST",
        headers: makeHeaders("user-token"),
        body: JSON.stringify({ name: "Unauthorized Category" }),
      }),
    );
    expect(res.status).toBe(403);
  });
});
