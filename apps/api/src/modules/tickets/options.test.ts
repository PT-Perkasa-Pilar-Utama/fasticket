import { describe, expect, it } from "bun:test";
import { ERROR_CODES, type TicketOptionItem } from "@fasticket/shared";
import { Elysia } from "elysia";
import type { Actor } from "../../shared/auth";
import { buildErrorResponse } from "../../shared/error-handler";
import { createRequestId } from "../../shared/http";
import { createTicketOptionsRoutes } from "./options-routes";
import { createTicketOptionsService, type TicketOptionsRepository } from "./options-service";

const CAT_A = { id: "33333333-3333-4333-8333-000000000001", name: "Access Request" };
const CAT_B = { id: "33333333-3333-4333-8333-000000000002", name: "New Email Creation" };
const CAT_C = { id: "33333333-3333-4333-8333-000000000003", name: "Project Issue" };

const DIV_A = { id: "44444444-4444-4444-8444-000000000001", name: "HR" };
const DIV_B = { id: "44444444-4444-4444-8444-000000000002", name: "Infrastructure" };

const PROJ_A = { id: "55555555-5555-4555-8555-000000000001", name: "New JFAST" };

interface OptionRow extends TicketOptionItem {
  extraSecret?: string;
}

function paginate<T>(rows: readonly T[], page: number, pageSize: number) {
  const start = (page - 1) * pageSize;
  return { items: rows.slice(start, start + pageSize), total: rows.length };
}

function createOptionsHarness() {
  const categories: OptionRow[] = [
    { ...CAT_A, extraSecret: "should-not-leak" },
    { ...CAT_B, extraSecret: "should-not-leak" },
    { ...CAT_C, extraSecret: "should-not-leak" },
  ];
  const divisions: OptionRow[] = [
    { ...DIV_A, extraSecret: "should-not-leak" },
    { ...DIV_B, extraSecret: "should-not-leak" },
  ];
  const projects: OptionRow[] = [{ ...PROJ_A, extraSecret: "should-not-leak" }];

  const repository: TicketOptionsRepository = {
    async listCategoriesPage(page, pageSize) {
      return paginate(categories, page, pageSize);
    },
    async listDivisionsPage(page, pageSize) {
      return paginate(divisions, page, pageSize);
    },
    async listProjectsPage(page, pageSize) {
      return paginate(projects, page, pageSize);
    },
  };

  const actors = new Map<string, Actor>([
    [
      "ticket-read-only",
      {
        userId: "22222222-2222-4222-8222-000000000001",
        roleId: "r-user",
        roleName: "User",
        divisionId: DIV_A.id,
        permissions: new Set(["ticket.read"]),
      },
    ],
    [
      "ticket-create-only",
      {
        userId: "22222222-2222-4222-8222-000000000002",
        roleId: "r-user",
        roleName: "User",
        divisionId: DIV_A.id,
        permissions: new Set(["ticket.create"]),
      },
    ],
    [
      "management-read-only",
      {
        userId: "22222222-2222-4222-8222-000000000003",
        roleId: "r-mgr",
        roleName: "Custom",
        divisionId: DIV_A.id,
        permissions: new Set(["category.read", "division.read", "project.read"]),
      },
    ],
  ]);

  const service = createTicketOptionsService(repository);
  const testApp = new Elysia()
    .onError({ as: "global" }, ({ code, error, set }) => {
      const mapped = buildErrorResponse(code, error, createRequestId());
      set.status = mapped.status;
      return mapped.body;
    })
    .use(createTicketOptionsRoutes(service, async (token) => actors.get(token) ?? null));

  return { testApp };
}

interface ErrorBody {
  error: {
    code: string;
    fields?: Array<{ field: string; message?: string }>;
  };
}

async function readErrorBody(response: Response): Promise<ErrorBody> {
  return (await response.json()) as ErrorBody;
}

describe("Issue #80 Ticket Reference Options API", () => {
  it("allows ticket.read-only actor to list paginated categories with only id and name (AC-09.01, AC-10.01)", async () => {
    const { testApp } = createOptionsHarness();
    const res = await testApp.handle(
      new Request("http://localhost/api/v1/ticket-options/categories?page=1&pageSize=2", {
        headers: { cookie: "ft_session=ticket-read-only" },
      }),
    );
    expect(res.status).toBe(200);
    const body = (await res.json()) as {
      data: Array<Record<string, unknown>>;
      meta: { page: number; pageSize: number; total: number; totalPages: number };
    };
    expect(body.data).toEqual([CAT_A, CAT_B]);
    expect(Object.keys(body.data[0] ?? {}).sort()).toEqual(["id", "name"]);
    expect(body.meta).toEqual({ page: 1, pageSize: 2, total: 3, totalPages: 2 });
  });

  it("allows ticket.create-only actor to list categories, divisions, and projects without management read permissions (AC-08.01, AC-08.04)", async () => {
    const { testApp } = createOptionsHarness();
    const [catRes, divRes, projRes] = await Promise.all([
      testApp.handle(
        new Request("http://localhost/api/v1/ticket-options/categories", {
          headers: { cookie: "ft_session=ticket-create-only" },
        }),
      ),
      testApp.handle(
        new Request("http://localhost/api/v1/ticket-options/divisions", {
          headers: { cookie: "ft_session=ticket-create-only" },
        }),
      ),
      testApp.handle(
        new Request("http://localhost/api/v1/ticket-options/projects", {
          headers: { cookie: "ft_session=ticket-create-only" },
        }),
      ),
    ]);

    expect(catRes.status).toBe(200);
    expect(divRes.status).toBe(200);
    expect(projRes.status).toBe(200);

    const divBody = (await divRes.json()) as {
      data: Array<Record<string, unknown>>;
      meta: { page: number; pageSize: number; total: number; totalPages: number };
    };
    expect(divBody.data).toEqual([DIV_A, DIV_B]);
    expect(Object.keys(divBody.data[0] ?? {}).sort()).toEqual(["id", "name"]);
    expect(divBody.meta).toEqual({ page: 1, pageSize: 20, total: 2, totalPages: 1 });

    const projBody = (await projRes.json()) as { data: Array<Record<string, unknown>> };
    expect(projBody.data).toEqual([PROJ_A]);
    expect(Object.keys(projBody.data[0] ?? {}).sort()).toEqual(["id", "name"]);
  });

  it("returns 403 FORBIDDEN on categories when actor has neither ticket.read nor ticket.create", async () => {
    const { testApp } = createOptionsHarness();
    const res = await testApp.handle(
      new Request("http://localhost/api/v1/ticket-options/categories", {
        headers: { cookie: "ft_session=management-read-only" },
      }),
    );
    expect(res.status).toBe(403);
    const body = (await res.json()) as { error: { code: string } };
    expect(body.error.code).toBe(ERROR_CODES.FORBIDDEN);
  });

  it("returns 403 FORBIDDEN on divisions and projects when actor lacks ticket.create", async () => {
    const { testApp } = createOptionsHarness();
    const [divRes, projRes] = await Promise.all([
      testApp.handle(
        new Request("http://localhost/api/v1/ticket-options/divisions", {
          headers: { cookie: "ft_session=ticket-read-only" },
        }),
      ),
      testApp.handle(
        new Request("http://localhost/api/v1/ticket-options/projects", {
          headers: { cookie: "ft_session=ticket-read-only" },
        }),
      ),
    ]);
    expect(divRes.status).toBe(403);
    expect(projRes.status).toBe(403);
    const divErr = (await divRes.json()) as { error: { code: string } };
    const projErr = (await projRes.json()) as { error: { code: string } };
    expect(divErr.error.code).toBe(ERROR_CODES.FORBIDDEN);
    expect(projErr.error.code).toBe(ERROR_CODES.FORBIDDEN);
  });

  it("returns 401 UNAUTHENTICATED when session cookie is missing", async () => {
    const { testApp } = createOptionsHarness();
    const [catRes, divRes, projRes] = await Promise.all([
      testApp.handle(new Request("http://localhost/api/v1/ticket-options/categories")),
      testApp.handle(new Request("http://localhost/api/v1/ticket-options/divisions")),
      testApp.handle(new Request("http://localhost/api/v1/ticket-options/projects")),
    ]);
    expect(catRes.status).toBe(401);
    expect(divRes.status).toBe(401);
    expect(projRes.status).toBe(401);
    const [catErr, divErr, projErr] = await Promise.all([
      readErrorBody(catRes),
      readErrorBody(divRes),
      readErrorBody(projRes),
    ]);
    expect(catErr.error.code).toBe(ERROR_CODES.UNAUTHENTICATED);
    expect(divErr.error.code).toBe(ERROR_CODES.UNAUTHENTICATED);
    expect(projErr.error.code).toBe(ERROR_CODES.UNAUTHENTICATED);
  });

  it("rejects fractional pagination, pageSize > 100, and unknown query params with 422 VALIDATION_ERROR", async () => {
    const { testApp } = createOptionsHarness();
    const [fracPage, fracSize, hugeSize, unknownKey] = await Promise.all([
      testApp.handle(
        new Request("http://localhost/api/v1/ticket-options/categories?page=1.5", {
          headers: { cookie: "ft_session=ticket-read-only" },
        }),
      ),
      testApp.handle(
        new Request("http://localhost/api/v1/ticket-options/divisions?pageSize=2.5", {
          headers: { cookie: "ft_session=ticket-create-only" },
        }),
      ),
      testApp.handle(
        new Request("http://localhost/api/v1/ticket-options/projects?pageSize=101", {
          headers: { cookie: "ft_session=ticket-create-only" },
        }),
      ),
      testApp.handle(
        new Request("http://localhost/api/v1/ticket-options/categories?q=hack", {
          headers: { cookie: "ft_session=ticket-read-only" },
        }),
      ),
    ]);

    expect(fracPage.status).toBe(422);
    expect(fracSize.status).toBe(422);
    expect(hugeSize.status).toBe(422);
    expect(unknownKey.status).toBe(422);

    const [fracPageErr, fracSizeErr, hugeSizeErr, unknownKeyErr] = await Promise.all([
      readErrorBody(fracPage),
      readErrorBody(fracSize),
      readErrorBody(hugeSize),
      readErrorBody(unknownKey),
    ]);
    expect(fracPageErr.error.code).toBe(ERROR_CODES.VALIDATION_ERROR);
    expect(fracSizeErr.error.code).toBe(ERROR_CODES.VALIDATION_ERROR);
    expect(hugeSizeErr.error.code).toBe(ERROR_CODES.VALIDATION_ERROR);
    expect(unknownKeyErr.error.code).toBe(ERROR_CODES.VALIDATION_ERROR);
    expect(unknownKeyErr.error.fields?.some((field) => field.field === "q")).toBe(true);
  });
});
