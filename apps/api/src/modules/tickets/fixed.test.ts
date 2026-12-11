import { describe, expect, it } from "bun:test";
import { ERROR_CODES, type TicketDto } from "@fasticket/shared";
import { Elysia } from "elysia";
import type { Actor } from "../../shared/auth";
import type { DbExecutor } from "../../shared/db/client";
import { buildErrorResponse } from "../../shared/error-handler";
import { createRequestId, SESSION_COOKIE_NAME } from "../../shared/http";
import type { RecordAuditInput } from "../audit/service";
import type { NotificationInsertRow } from "../notifications/service";
import { createTicketFixedRoutes } from "./fixed-routes";
import { createTicketFixedService, type TicketFixedRepository } from "./fixed-service";

const TICKET_ID = "77777777-7777-4777-8777-000000000001";
const MISSING_TICKET_ID = "77777777-7777-4777-8777-000000000099";
const AGENT_ID = "22222222-2222-4222-8222-222222222221";
const OTHER_AGENT_ID = "22222222-2222-4222-8222-222222222229";
const CREATOR_ID = "22222222-2222-4222-8222-222222222222";
const DIV_INFRA_ID = "33333333-3333-4333-8333-333333333331";
const DIV_HR_ID = "33333333-3333-4333-8333-333333333332";
const ORIGIN = "http://localhost:5173";

const ACTORS: Record<string, Actor> = {
  agent: {
    userId: AGENT_ID,
    roleId: "44444444-4444-4444-8444-444444444443",
    roleName: "Agent",
    divisionId: DIV_INFRA_ID,
    permissions: new Set(["ticket.update"]),
  },
  creator: {
    userId: CREATOR_ID,
    roleId: "44444444-4444-4444-8444-444444444444",
    roleName: "User",
    divisionId: DIV_HR_ID,
    permissions: new Set(["ticket.update"]),
  },
  "other-agent": {
    userId: OTHER_AGENT_ID,
    roleId: "44444444-4444-4444-8444-444444444443",
    roleName: "Agent",
    divisionId: DIV_INFRA_ID,
    permissions: new Set(["ticket.update"]),
  },
};

function createFixedHarness(
  initialStatus: TicketDto["status"],
  options?: { simulateConflict?: boolean },
) {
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
    fixedAt: null,
    doneAt: null,
    createdAt: "2026-02-05T00:00:00.000Z",
    updatedAt: "2026-02-05T01:00:00.000Z",
  };
  const notifications: NotificationInsertRow[] = [];
  const audits: RecordAuditInput[] = [];

  const repository: TicketFixedRepository = {
    async runInTransaction(fn) {
      return fn({} as DbExecutor);
    },
    async findTicketDtoById(id) {
      return id === TICKET_ID ? { ...ticket } : null;
    },
    async conditionalMarkFixed(id, now) {
      if (options?.simulateConflict || id !== TICKET_ID || ticket.status !== "In Progress") {
        return false;
      }
      ticket = {
        ...ticket,
        status: "Fixed",
        fixedAt: now.toISOString(),
        updatedAt: now.toISOString(),
      };
      return true;
    },
  };

  const service = createTicketFixedService({
    repository,
    notifyUsers: async (rows) => {
      notifications.push(...rows);
    },
    recordAudit: async (entry) => {
      audits.push(entry);
    },
    emitStatusChanged: async () => {},
    now: () => new Date("2026-02-05T03:00:00.000Z"),
  });

  const app = new Elysia()
    .onError({ as: "global" }, ({ code, error, set }) => {
      const mapped = buildErrorResponse(code, error, createRequestId());
      set.status = mapped.status;
      return mapped.body;
    })
    .use(createTicketFixedRoutes(service, async (token) => ACTORS[token] ?? null));

  return { app, notifications, audits };
}

describe("US-22 Mark Ticket Fixed API", () => {
  it("transitions In Progress -> Fixed, sets fixedAt, notifies creator, and audits (AC-22.01)", async () => {
    const { app, notifications, audits } = createFixedHarness("In Progress");

    const res = await app.handle(
      new Request(`http://localhost/api/v1/tickets/${TICKET_ID}/fixed`, {
        method: "POST",
        headers: { cookie: `${SESSION_COOKIE_NAME}=agent`, origin: ORIGIN },
      }),
    );
    expect(res.status).toBe(200);
    const body = (await res.json()) as { data: TicketDto };
    expect(body.data.status).toBe("Fixed");
    expect(body.data.fixedAt).toBe("2026-02-05T03:00:00.000Z");
    expect(notifications[0]?.type).toBe("ticket_fixed");
    expect(notifications[0]?.userId).toBe(CREATOR_ID);
    expect(audits).toHaveLength(1);
  });

  it("blocks marking Fixed from Pending and all other non-In-Progress statuses with 422 INVALID_TRANSITION (AC-22.02)", async () => {
    const illegalStatuses: TicketDto["status"][] = [
      "Open",
      "Acknowledged",
      "Pending",
      "Fixed",
      "Done",
    ];
    for (const status of illegalStatuses) {
      const { app } = createFixedHarness(status);
      const res = await app.handle(
        new Request(`http://localhost/api/v1/tickets/${TICKET_ID}/fixed`, {
          method: "POST",
          headers: { cookie: `${SESSION_COOKIE_NAME}=agent`, origin: ORIGIN },
        }),
      );
      expect(res.status).toBe(422);
      expect(((await res.json()) as { error: { code: string } }).error.code).toBe(
        ERROR_CODES.INVALID_TRANSITION,
      );
    }
  });

  it("returns 403 FORBIDDEN when the ticket creator attempts to mark Fixed (AC-22.01)", async () => {
    const { app, notifications, audits } = createFixedHarness("In Progress");
    const res = await app.handle(
      new Request(`http://localhost/api/v1/tickets/${TICKET_ID}/fixed`, {
        method: "POST",
        headers: { cookie: `${SESSION_COOKIE_NAME}=creator`, origin: ORIGIN },
      }),
    );
    expect(res.status).toBe(403);
    expect(((await res.json()) as { error: { code: string } }).error.code).toBe(
      ERROR_CODES.FORBIDDEN,
    );
    expect(notifications).toHaveLength(0);
    expect(audits).toHaveLength(0);
  });

  it("returns 404 NOT_FOUND for an out-of-scope Agent (AC-22.01)", async () => {
    const { app } = createFixedHarness("In Progress");
    const res = await app.handle(
      new Request(`http://localhost/api/v1/tickets/${TICKET_ID}/fixed`, {
        method: "POST",
        headers: { cookie: `${SESSION_COOKIE_NAME}=other-agent`, origin: ORIGIN },
      }),
    );
    expect(res.status).toBe(404);
    expect(((await res.json()) as { error: { code: string } }).error.code).toBe(
      ERROR_CODES.NOT_FOUND,
    );
  });

  it("returns 404 NOT_FOUND for a missing ticket ID (AC-22.01)", async () => {
    const { app } = createFixedHarness("In Progress");
    const res = await app.handle(
      new Request(`http://localhost/api/v1/tickets/${MISSING_TICKET_ID}/fixed`, {
        method: "POST",
        headers: { cookie: `${SESSION_COOKIE_NAME}=agent`, origin: ORIGIN },
      }),
    );
    expect(res.status).toBe(404);
    expect(((await res.json()) as { error: { code: string } }).error.code).toBe(
      ERROR_CODES.NOT_FOUND,
    );
  });

  it("returns 409 CONFLICT on concurrent status change with zero side effects (AC-22.01)", async () => {
    const { app, notifications, audits } = createFixedHarness("In Progress", {
      simulateConflict: true,
    });
    const res = await app.handle(
      new Request(`http://localhost/api/v1/tickets/${TICKET_ID}/fixed`, {
        method: "POST",
        headers: { cookie: `${SESSION_COOKIE_NAME}=agent`, origin: ORIGIN },
      }),
    );
    expect(res.status).toBe(409);
    expect(((await res.json()) as { error: { code: string } }).error.code).toBe(
      ERROR_CODES.CONFLICT,
    );
    expect(notifications).toHaveLength(0);
    expect(audits).toHaveLength(0);
  });
});
