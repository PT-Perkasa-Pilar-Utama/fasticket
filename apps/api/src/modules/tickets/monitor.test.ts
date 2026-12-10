import { describe, expect, it } from "bun:test";
import { ERROR_CODES, type TicketStatusMonitorDto } from "@fasticket/shared";
import { Elysia } from "elysia";
import type { Actor } from "../../shared/auth";
import { buildErrorResponse } from "../../shared/error-handler";
import { createRequestId, SESSION_COOKIE_NAME } from "../../shared/http";
import { createTicketMonitorRoutes } from "./monitor-routes";
import { createTicketMonitorService, type TicketMonitorRecord } from "./monitor-service";

const DIV_HR_ID = "33333333-3333-4333-8333-333333333331";
const DIV_INFRA_ID = "33333333-3333-4333-8333-333333333332";
const DIV_MKT_ID = "33333333-3333-4333-8333-333333333333";
const USER_HR_ID = "22222222-2222-4222-8222-222222222221";
const USER_MKT_ID = "22222222-2222-4222-8222-222222222222";

const ACTORS: Record<string, Actor> = {
  hr: {
    userId: USER_HR_ID,
    roleId: "44444444-4444-4444-8444-444444444444",
    roleName: "User",
    divisionId: DIV_HR_ID,
    permissions: new Set(["ticket.read"]),
  },
  mkt: {
    userId: USER_MKT_ID,
    roleId: "44444444-4444-4444-8444-444444444444",
    roleName: "User",
    divisionId: DIV_MKT_ID,
    permissions: new Set(["ticket.read"]),
  },
  noPerm: {
    userId: USER_HR_ID,
    roleId: "44444444-4444-4444-8444-444444444444",
    roleName: "User",
    divisionId: DIV_HR_ID,
    permissions: new Set(),
  },
};

function createTestHarness() {
  const store = new Map<string, TicketMonitorRecord>([
    [
      "TKT-20260205-0001",
      {
        code: "TKT-20260205-0001",
        title: "Pembuatan Email PPU",
        status: "In Progress",
        category: { id: "55555555-5555-4555-8555-555555555551", name: "New Email Creation" },
        fromDivision: { id: DIV_HR_ID, name: "HR" },
        toDivision: { id: DIV_INFRA_ID, name: "Infrastructure" },
        createdById: USER_HR_ID,
        assigneeId: null,
        destinationDivisionId: DIV_INFRA_ID,
        lastUpdatedAt: new Date("2026-02-05T08:30:00.000Z"),
      },
    ],
  ]);

  const service = createTicketMonitorService({
    findByCode: async (code) => store.get(code) ?? null,
  });

  const app = new Elysia()
    .onError({ as: "global" }, ({ code, error, set }) => {
      const mapped = buildErrorResponse(code, error, createRequestId());
      set.status = mapped.status;
      return mapped.body;
    })
    .use(createTicketMonitorRoutes(service, async (token) => ACTORS[token] ?? null));

  return { app };
}

describe("US-16 Ticket Code Monitoring API", () => {
  it("returns compact status DTO for a visible ticket and normalizes lowercase code (AC-16.03)", async () => {
    const { app } = createTestHarness();

    const res = await app.handle(
      new Request("http://localhost/api/v1/tickets/by-code/tkt-20260205-0001", {
        headers: { cookie: `${SESSION_COOKIE_NAME}=hr` },
      }),
    );
    expect(res.status).toBe(200);
    const body = (await res.json()) as { data: TicketStatusMonitorDto };
    expect(body.data).toEqual({
      code: "TKT-20260205-0001",
      title: "Pembuatan Email PPU",
      status: "In Progress",
      category: { id: "55555555-5555-4555-8555-555555555551", name: "New Email Creation" },
      fromDivision: { id: DIV_HR_ID, name: "HR" },
      toDivision: { id: DIV_INFRA_ID, name: "Infrastructure" },
      lastUpdatedAt: "2026-02-05T08:30:00.000Z",
    });
  });

  it("returns generic 404 NOT_FOUND for non-existent and out-of-scope ticket codes (AC-16.04, AC-16.05)", async () => {
    const { app } = createTestHarness();

    const missing = await app.handle(
      new Request("http://localhost/api/v1/tickets/by-code/TKT-20260205-9999", {
        headers: { cookie: `${SESSION_COOKIE_NAME}=hr` },
      }),
    );
    expect(missing.status).toBe(404);
    const missingBody = (await missing.json()) as { error: { code: string; message: string } };
    expect(missingBody.error.code).toBe(ERROR_CODES.NOT_FOUND);
    expect(missingBody.error.message).toBe("Tiket tidak ditemukan atau Anda tidak memiliki akses");

    const outOfScope = await app.handle(
      new Request("http://localhost/api/v1/tickets/by-code/TKT-20260205-0001", {
        headers: { cookie: `${SESSION_COOKIE_NAME}=mkt` },
      }),
    );
    expect(outOfScope.status).toBe(404);
    const outBody = (await outOfScope.json()) as { error: { code: string; message: string } };
    expect(outBody.error.code).toBe(ERROR_CODES.NOT_FOUND);
    expect(outBody.error.message).toBe("Tiket tidak ditemukan atau Anda tidak memiliki akses");
  });

  it("rejects malformed ticket codes with 422 and enforces ticket.read permission", async () => {
    const { app } = createTestHarness();

    const bad = await app.handle(
      new Request("http://localhost/api/v1/tickets/by-code/INVALID-123", {
        headers: { cookie: `${SESSION_COOKIE_NAME}=hr` },
      }),
    );
    expect(bad.status).toBe(422);

    const forbidden = await app.handle(
      new Request("http://localhost/api/v1/tickets/by-code/TKT-20260205-0001", {
        headers: { cookie: `${SESSION_COOKIE_NAME}=noPerm` },
      }),
    );
    expect(forbidden.status).toBe(403);
  });
});
