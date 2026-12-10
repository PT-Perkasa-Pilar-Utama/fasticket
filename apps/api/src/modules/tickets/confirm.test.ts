import { describe, expect, it } from "bun:test";
import { ERROR_CODES, type TicketDto } from "@fasticket/shared";
import { Elysia } from "elysia";
import type { Actor } from "../../shared/auth";
import type { DbExecutor } from "../../shared/db/client";
import { buildErrorResponse } from "../../shared/error-handler";
import { createRequestId, SESSION_COOKIE_NAME } from "../../shared/http";
import type { RecordAuditInput } from "../audit/service";
import type { NotificationInsertRow } from "../notifications/service";
import { createTicketConfirmRoutes } from "./confirm-routes";
import { createTicketConfirmService, type TicketConfirmRepository } from "./confirm-service";

const TICKET_ID = "77777777-7777-4777-8777-000000000001";
const CREATOR_ID = "22222222-2222-4222-8222-222222222221";
const AGENT_ID = "22222222-2222-4222-8222-222222222222";
const HEAD_ID = "22222222-2222-4222-8222-222222222223";
const DIV_INFRA_ID = "33333333-3333-4333-8333-333333333331";
const ORIGIN = "http://localhost:5173";

const ACTORS: Record<string, Actor> = {
  creator: {
    userId: CREATOR_ID,
    roleId: "44444444-4444-4444-8444-444444444444",
    roleName: "User",
    divisionId: "33333333-3333-4333-8333-333333333332",
    permissions: new Set(["ticket.read"]),
  },
  agent: {
    userId: AGENT_ID,
    roleId: "44444444-4444-4444-8444-444444444443",
    roleName: "Agent",
    divisionId: DIV_INFRA_ID,
    permissions: new Set(["ticket.read"]),
  },
};

function createConfirmHarness(initialStatus: TicketDto["status"]) {
  let ticket: TicketDto = {
    id: TICKET_ID,
    code: "TKT-20260205-0001",
    title: "Pembuatan Email PPU",
    description: "Desc",
    status: initialStatus,
    priority: "Medium",
    category: { id: "55555555-5555-4555-8555-555555555551", name: "New Email Creation" },
    project: null,
    destinationDivision: { id: DIV_INFRA_ID, name: "Infrastructure" },
    createdBy: { id: CREATOR_ID, name: "HR User", username: "hr" },
    assignee: { id: AGENT_ID, name: "Tatang", username: "tatang" },
    pending: null,
    attachmentCount: 0,
    commentCount: 0,
    acknowledgedAt: "2026-02-05T01:00:00.000Z",
    fixedAt: initialStatus === "Fixed" ? "2026-02-05T03:00:00.000Z" : null,
    doneAt: null,
    createdAt: "2026-02-05T00:00:00.000Z",
    updatedAt: "2026-02-05T03:00:00.000Z",
  };
  const notifications: NotificationInsertRow[] = [];
  const audits: RecordAuditInput[] = [];

  const repository: TicketConfirmRepository = {
    async runInTransaction(fn) {
      return fn({} as DbExecutor);
    },
    async findTicketDtoById(id) {
      return id === TICKET_ID ? { ...ticket } : null;
    },
    async conditionalConfirm(id, completed, now) {
      if (id !== TICKET_ID || ticket.status !== "Fixed") return false;
      ticket = completed
        ? { ...ticket, status: "Done", doneAt: now.toISOString(), updatedAt: now.toISOString() }
        : { ...ticket, status: "In Progress", fixedAt: null, updatedAt: now.toISOString() };
      return true;
    },
  };

  const service = createTicketConfirmService({
    repository,
    findDivisionHeadUserIds: async () => [HEAD_ID],
    notifyUsers: async (rows) => {
      notifications.push(...rows);
    },
    recordAudit: async (entry) => {
      audits.push(entry);
    },
    emitStatusChanged: async () => {},
    now: () => new Date("2026-02-05T04:00:00.000Z"),
  });

  const app = new Elysia()
    .onError({ as: "global" }, ({ code, error, set }) => {
      const mapped = buildErrorResponse(code, error, createRequestId());
      set.status = mapped.status;
      return mapped.body;
    })
    .use(createTicketConfirmRoutes(service, async (token) => ACTORS[token] ?? null));

  return { app, notifications, audits };
}

describe("US-23 Ticket Completion Confirmation API", () => {
  it("moves Fixed -> Done when creator confirms completed=true and notifies assignee and Head (AC-23.01, AC-23.02)", async () => {
    const { app, notifications, audits } = createConfirmHarness("Fixed");

    const res = await app.handle(
      new Request(`http://localhost/api/v1/tickets/${TICKET_ID}/confirm`, {
        method: "POST",
        headers: {
          cookie: `${SESSION_COOKIE_NAME}=creator`,
          origin: ORIGIN,
          "content-type": "application/json",
        },
        body: JSON.stringify({ completed: true }),
      }),
    );
    expect(res.status).toBe(200);
    const body = (await res.json()) as { data: TicketDto };
    expect(body.data.status).toBe("Done");
    expect(body.data.doneAt).toBe("2026-02-05T04:00:00.000Z");
    expect(notifications.map((n) => n.userId).sort()).toEqual([AGENT_ID, HEAD_ID]);
    expect(audits).toHaveLength(1);
  });

  it("moves Fixed -> In Progress and clears fixedAt when creator confirms completed=false (AC-23.03)", async () => {
    const { app } = createConfirmHarness("Fixed");

    const res = await app.handle(
      new Request(`http://localhost/api/v1/tickets/${TICKET_ID}/confirm`, {
        method: "POST",
        headers: {
          cookie: `${SESSION_COOKIE_NAME}=creator`,
          origin: ORIGIN,
          "content-type": "application/json",
        },
        body: JSON.stringify({ completed: false }),
      }),
    );
    expect(res.status).toBe(200);
    const body = (await res.json()) as { data: TicketDto };
    expect(body.data.status).toBe("In Progress");
    expect(body.data.fixedAt).toBeNull();
  });

  it("rejects confirm when ticket is not Fixed and forbids non-creator (AC-23.04)", async () => {
    const { app: inProgApp } = createConfirmHarness("In Progress");
    const badState = await inProgApp.handle(
      new Request(`http://localhost/api/v1/tickets/${TICKET_ID}/confirm`, {
        method: "POST",
        headers: {
          cookie: `${SESSION_COOKIE_NAME}=creator`,
          origin: ORIGIN,
          "content-type": "application/json",
        },
        body: JSON.stringify({ completed: true }),
      }),
    );
    expect(badState.status).toBe(422);
    expect(((await badState.json()) as { error: { code: string } }).error.code).toBe(
      ERROR_CODES.INVALID_TRANSITION,
    );

    const { app: fixedApp } = createConfirmHarness("Fixed");
    const forbidden = await fixedApp.handle(
      new Request(`http://localhost/api/v1/tickets/${TICKET_ID}/confirm`, {
        method: "POST",
        headers: {
          cookie: `${SESSION_COOKIE_NAME}=agent`,
          origin: ORIGIN,
          "content-type": "application/json",
        },
        body: JSON.stringify({ completed: true }),
      }),
    );
    expect(forbidden.status).toBe(403);
  });
});
