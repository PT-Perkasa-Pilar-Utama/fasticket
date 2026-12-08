import { describe, expect, it } from "bun:test";
import { ERROR_CODES, type ProjectDto } from "@fasticket/shared";
import { Elysia } from "elysia";
import type { Actor } from "../../shared/auth";
import { buildErrorResponse } from "../../shared/error-handler";
import { createRequestId } from "../../shared/http";
import type { RecordAuditInput } from "../audit/service";
import type { ProjectsRepository } from "./projects-repository";
import { createProjectsRoutes } from "./projects-routes";
import { createProjectsService } from "./projects-service";

const ADMIN_ID = "11111111-1111-4111-8111-111111111111";
const ALLOWED_ORIGIN = "http://localhost:5173";

interface StoredProject {
  id: string;
  name: string;
  startDate: string;
  endDate: string | null;
  createdAt: Date;
  updatedAt: Date;
  deletedAt: Date | null;
}

function createProjectsHarness() {
  const store = new Map<string, StoredProject>();
  const activeTicketProjectIds = new Set<string>();
  const auditEvents: RecordAuditInput[] = [];
  let seq = 1;

  const toDto = (row: StoredProject): ProjectDto => ({
    id: row.id,
    name: row.name,
    startDate: row.startDate,
    endDate: row.endDate,
    createdAt: row.createdAt.toISOString(),
    updatedAt: row.updatedAt.toISOString(),
  });

  const repository: ProjectsRepository = {
    async runInTransaction(fn) {
      return fn({} as never);
    },
    async listProjects(query) {
      let rows = [...store.values()].filter((p) => p.deletedAt === null);
      if (query.q) {
        const needle = query.q.toLowerCase();
        rows = rows.filter((p) => p.name.toLowerCase().includes(needle));
      }
      const start = (query.page - 1) * query.pageSize;
      return {
        items: rows.slice(start, start + query.pageSize).map(toDto),
        total: rows.length,
      };
    },
    async findProjectById(id) {
      const row = store.get(id);
      return row && row.deletedAt === null ? toDto(row) : null;
    },
    async lockActiveProjectForUpdate(id) {
      const row = store.get(id);
      return row && row.deletedAt === null ? toDto(row) : null;
    },
    async insertProject(values) {
      const id = `55555555-5555-4555-8555-${String(seq++).padStart(12, "0")}`;
      const now = new Date();
      const row: StoredProject = {
        id,
        name: values.name,
        startDate: values.startDate,
        endDate: values.endDate,
        createdAt: now,
        updatedAt: now,
        deletedAt: null,
      };
      store.set(id, row);
      return toDto(row);
    },
    async updateProject(id, values) {
      const row = store.get(id);
      if (!row || row.deletedAt !== null) return null;
      const updated: StoredProject = {
        ...row,
        ...(values.name !== undefined ? { name: values.name } : {}),
        ...(values.startDate !== undefined ? { startDate: values.startDate } : {}),
        ...(values.endDate !== undefined ? { endDate: values.endDate } : {}),
        updatedAt: values.updatedAt,
      };
      store.set(id, updated);
      return toDto(updated);
    },
    async softDeleteProject(id, deletedAt) {
      const row = store.get(id);
      if (!row || row.deletedAt !== null) return;
      store.set(id, { ...row, deletedAt, updatedAt: deletedAt });
    },
  };

  const service = createProjectsService({
    repository,
    hasActiveTicketsForProject: async (projectId) => activeTicketProjectIds.has(projectId),
    recordAudit: async (event) => {
      auditEvents.push(event);
    },
  });

  const adminActor: Actor = {
    userId: ADMIN_ID,
    roleId: "99999999-9999-4999-8999-999999999999",
    roleName: "Admin",
    divisionId: "33333333-3333-4333-8333-000000000001",
    permissions: new Set(["project.read", "project.create", "project.update", "project.delete"]),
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
      createProjectsRoutes(service, async (token) => (token === "admin-token" ? adminActor : null)),
    );

  return { testApp, activeTicketProjectIds, auditEvents };
}

function makeHeaders(includeOrigin = true): Record<string, string> {
  return {
    cookie: "ft_session=admin-token",
    "content-type": "application/json",
    ...(includeOrigin ? { origin: ALLOWED_ORIGIN } : {}),
  };
}

describe("US-04 Projects API", () => {
  it("lists, creates, updates, and soft-deletes a project with valid dates (AC-04.01, AC-04.03, AC-04.05, AC-04.08)", async () => {
    const { testApp, auditEvents } = createProjectsHarness();

    const createRes = await testApp.handle(
      new Request("http://localhost/api/v1/projects", {
        method: "POST",
        headers: makeHeaders(),
        body: JSON.stringify({
          name: "JFAST",
          startDate: "2026-02-04",
          endDate: "2026-07-04",
        }),
      }),
    );
    expect(createRes.status).toBe(201);
    const created = ((await createRes.json()) as { data: ProjectDto }).data;
    expect(created.name).toBe("JFAST");
    expect(created.endDate).toBe("2026-07-04");

    const listRes = await testApp.handle(
      new Request("http://localhost/api/v1/projects?sort=startDate&order=asc", {
        headers: makeHeaders(false),
      }),
    );
    expect(listRes.status).toBe(200);
    expect(((await listRes.json()) as { meta: { total: number } }).meta.total).toBe(1);

    const patchRes = await testApp.handle(
      new Request(`http://localhost/api/v1/projects/${created.id}`, {
        method: "PATCH",
        headers: makeHeaders(),
        body: JSON.stringify({ name: "New JFAST" }),
      }),
    );
    expect(patchRes.status).toBe(200);
    expect(((await patchRes.json()) as { data: ProjectDto }).data.name).toBe("New JFAST");

    const delRes = await testApp.handle(
      new Request(`http://localhost/api/v1/projects/${created.id}`, {
        method: "DELETE",
        headers: makeHeaders(),
      }),
    );
    expect(delRes.status).toBe(204);
    expect(auditEvents.map((e) => e.action)).toEqual([
      "project.created",
      "project.updated",
      "project.deleted",
    ]);
  });

  it("allows creating an ongoing project with null endDate (AC-04.10)", async () => {
    const { testApp } = createProjectsHarness();
    const res = await testApp.handle(
      new Request("http://localhost/api/v1/projects", {
        method: "POST",
        headers: makeHeaders(),
        body: JSON.stringify({
          name: "Catalog App",
          startDate: "2026-02-04",
        }),
      }),
    );
    expect(res.status).toBe(201);
    const created = ((await res.json()) as { data: ProjectDto }).data;
    expect(created.endDate).toBeNull();
  });

  it("rejects endDate before or equal to startDate with VALIDATION_ERROR (AC-04.11)", async () => {
    const { testApp } = createProjectsHarness();
    const res = await testApp.handle(
      new Request("http://localhost/api/v1/projects", {
        method: "POST",
        headers: makeHeaders(),
        body: JSON.stringify({
          name: "LMS",
          startDate: "2026-02-04",
          endDate: "2026-01-04",
        }),
      }),
    );
    expect(res.status).toBe(422);
    const body = (await res.json()) as {
      error: { code: string; message: string; fields?: Array<{ field: string; message: string }> };
    };
    expect(body.error.code).toBe(ERROR_CODES.VALIDATION_ERROR);
    expect(body.error.message).toBe("Select End Date After Start Date");
    expect(body.error.fields?.[0]?.field).toBe("endDate");
  });

  it("blocks deleting a project with active tickets (AC-04.12)", async () => {
    const { testApp, activeTicketProjectIds } = createProjectsHarness();
    const createRes = await testApp.handle(
      new Request("http://localhost/api/v1/projects", {
        method: "POST",
        headers: makeHeaders(),
        body: JSON.stringify({ name: "Catalog App", startDate: "2026-02-04" }),
      }),
    );
    const created = ((await createRes.json()) as { data: ProjectDto }).data;
    activeTicketProjectIds.add(created.id);

    const delRes = await testApp.handle(
      new Request(`http://localhost/api/v1/projects/${created.id}`, {
        method: "DELETE",
        headers: makeHeaders(),
      }),
    );
    expect(delRes.status).toBe(409);
    const body = (await delRes.json()) as { error: { code: string; message: string } };
    expect(body.error.code).toBe(ERROR_CODES.PROJECT_HAS_ACTIVE_TICKETS);
    expect(body.error.message).toBe("This Project still has Active Ticket");
  });
});
