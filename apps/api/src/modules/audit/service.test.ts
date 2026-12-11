import { describe, expect, it } from "bun:test";
import { type AuditLogDto, ERROR_CODES } from "@fasticket/shared";
import { Elysia } from "elysia";
import type { Actor } from "../../shared/auth";
import { buildErrorResponse } from "../../shared/error-handler";
import { createRequestId, SESSION_COOKIE_NAME } from "../../shared/http";
import {
  computeAuditRetentionCutoff,
  createAuditQueryService,
  startAuditRetentionCleanupSchedule,
} from "./query-service";
import type { AuditLogRecord, AuditRepository } from "./repository";
import { createAuditRoutes } from "./routes";

const ADMIN_ID = "11111111-1111-4111-8111-111111111111";
const BUDI_ID = "22222222-2222-4222-8222-222222222221";

const ACTORS: Record<string, Actor> = {
  admin: {
    userId: ADMIN_ID,
    roleId: "00000000-0000-4000-8000-000000000001",
    roleName: "Admin",
    divisionId: "33333333-3333-4333-8333-333333333331",
    permissions: new Set(["ticket.read"]),
  },
  user: {
    userId: BUDI_ID,
    roleId: "00000000-0000-4000-8000-000000000004",
    roleName: "User",
    divisionId: "33333333-3333-4333-8333-333333333331",
    permissions: new Set(["ticket.read"]),
  },
};

function createAuditHarness() {
  const rows: AuditLogRecord[] = [
    {
      id: "99999999-9999-4999-8999-000000000001",
      actorUserId: BUDI_ID,
      action: "ticket.created",
      entityType: "ticket",
      entityId: "77777777-7777-4777-8777-000000000001",
      metadata: { ticketCode: "TKT-20260123-0001" },
      ipAddress: "127.0.0.1",
      userAgent: "test",
      createdAt: new Date("2026-01-23T05:00:00.000Z"),
    },
    {
      id: "99999999-9999-4999-8999-000000000002",
      actorUserId: ADMIN_ID,
      action: "auth.login_succeeded",
      entityType: "user",
      entityId: ADMIN_ID,
      metadata: null,
      ipAddress: "127.0.0.1",
      userAgent: "test",
      createdAt: new Date("2026-01-24T05:00:00.000Z"),
    },
  ];

  const matchesFilter = (
    row: AuditLogRecord,
    input: Parameters<AuditRepository["listAuditLogs"]>[0],
  ) =>
    [
      !input.fromDate || row.createdAt >= input.fromDate,
      !input.toDate || row.createdAt <= input.toDate,
      !input.actorId || row.actorUserId === input.actorId,
      !input.action || row.action === input.action,
      !input.entityType || row.entityType === input.entityType,
      !input.entityId || row.entityId === input.entityId,
    ].every(Boolean);

  const repository: AuditRepository = {
    async listAuditLogs(input) {
      const filtered = rows
        .filter((row) => matchesFilter(row, input))
        .sort((a, b) =>
          input.order === "asc"
            ? a.createdAt.getTime() - b.createdAt.getTime()
            : b.createdAt.getTime() - a.createdAt.getTime(),
        );
      const start = (input.page - 1) * input.pageSize;
      return { items: filtered.slice(start, start + input.pageSize), total: filtered.length };
    },
    async deleteOlderThan(cutoff) {
      return rows.filter((row) => row.createdAt < cutoff).length;
    },
  };

  const service = createAuditQueryService({
    repository,
    findUsersSummaryByIds: async () =>
      new Map([
        [BUDI_ID, { id: BUDI_ID, name: "Budi Budiman", username: "budi123" }],
        [ADMIN_ID, { id: ADMIN_ID, name: "System Admin", username: "admin" }],
      ]),
  });

  const app = new Elysia()
    .onError({ as: "global" }, ({ code, error, set }) => {
      const mapped = buildErrorResponse(code, error, createRequestId());
      set.status = mapped.status;
      return mapped.body;
    })
    .use(createAuditRoutes(service, async (token) => ACTORS[token] ?? null));

  return { app };
}

describe("US-18 Audit Trail API", () => {
  it("lists audit logs for Admin and filters by date and actorId (AC-18.01, AC-18.02, AC-18.03, AC-18.04)", async () => {
    const { app } = createAuditHarness();

    const allRes = await app.handle(
      new Request("http://localhost/api/v1/audit", {
        headers: { cookie: `${SESSION_COOKIE_NAME}=admin` },
      }),
    );
    expect(allRes.status).toBe(200);
    const allBody = (await allRes.json()) as { data: AuditLogDto[]; meta: { total: number } };
    expect(allBody.meta.total).toBe(2);

    const byDateRes = await app.handle(
      new Request("http://localhost/api/v1/audit?from=2026-01-23&to=2026-01-23", {
        headers: { cookie: `${SESSION_COOKIE_NAME}=admin` },
      }),
    );
    expect(byDateRes.status).toBe(200);
    const byDateBody = (await byDateRes.json()) as { data: AuditLogDto[] };
    expect(byDateBody.data).toHaveLength(1);
    expect(byDateBody.data[0]?.action).toBe("ticket.created");
    expect(byDateBody.data[0]?.actor?.username).toBe("budi123");

    const byActorRes = await app.handle(
      new Request(`http://localhost/api/v1/audit?actorId=${BUDI_ID}`, {
        headers: { cookie: `${SESSION_COOKIE_NAME}=admin` },
      }),
    );
    expect(byActorRes.status).toBe(200);
    const byActorBody = (await byActorRes.json()) as { data: AuditLogDto[] };
    expect(byActorBody.data).toHaveLength(1);
    expect(byActorBody.data[0]?.actor?.username).toBe("budi123");
  });

  it("forbids non-Admin roles, rejects unknown query params, and protects current year in retention", async () => {
    const { app } = createAuditHarness();

    const forbidden = await app.handle(
      new Request("http://localhost/api/v1/audit", {
        headers: { cookie: `${SESSION_COOKIE_NAME}=user` },
      }),
    );
    expect(forbidden.status).toBe(403);
    expect(((await forbidden.json()) as { error: { code: string } }).error.code).toBe(
      ERROR_CODES.FORBIDDEN,
    );

    const badQuery = await app.handle(
      new Request("http://localhost/api/v1/audit?unknown=1", {
        headers: { cookie: `${SESSION_COOKIE_NAME}=admin` },
      }),
    );
    expect(badQuery.status).toBe(422);

    const fractionalPage = await app.handle(
      new Request("http://localhost/api/v1/audit?page=1.5", {
        headers: { cookie: `${SESSION_COOKIE_NAME}=admin` },
      }),
    );
    expect(fractionalPage.status).toBe(422);
    expect(((await fractionalPage.json()) as { error: { code: string } }).error.code).toBe(
      ERROR_CODES.VALIDATION_ERROR,
    );

    const fractionalSize = await app.handle(
      new Request("http://localhost/api/v1/audit?pageSize=2.5", {
        headers: { cookie: `${SESSION_COOKIE_NAME}=admin` },
      }),
    );
    expect(fractionalSize.status).toBe(422);
    expect(((await fractionalSize.json()) as { error: { code: string } }).error.code).toBe(
      ERROR_CODES.VALIDATION_ERROR,
    );

    const cutoff = computeAuditRetentionCutoff(new Date("2026-12-09T00:00:00.000Z"));
    expect(cutoff.getUTCFullYear()).toBe(2024);

    let runs = 0;
    const schedule = startAuditRetentionCleanupSchedule({
      intervalMs: 15,
      runOnStart: true,
      runCleanup: async () => {
        runs += 1;
        return 0;
      },
    });
    expect(runs).toBe(1);
    await Bun.sleep(40);
    schedule.stop();
    expect(runs).toBeGreaterThanOrEqual(2);
  });
});
