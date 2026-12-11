import { describe, expect, it } from "bun:test";
import { ERROR_CODES, type TicketDto } from "@fasticket/shared";
import { Elysia } from "elysia";
import type { Actor } from "../../shared/auth";
import type { DbExecutor } from "../../shared/db/client";
import { buildErrorResponse } from "../../shared/error-handler";
import { createRequestId, SESSION_COOKIE_NAME } from "../../shared/http";
import type { RecordAuditInput } from "../audit/service";
import type { NotificationInsertRow } from "../notifications/service";
import { createTicketPendingRoutes } from "./pending-routes";
import { createTicketPendingService, type TicketPendingRepository } from "./pending-service";

const TICKET_ID = "77777777-7777-4777-8777-000000000001";
const MISSING_TICKET_ID = "77777777-7777-4777-8777-000000000099";
const AGENT_ID = "22222222-2222-4222-8222-222222222221";
const OTHER_AGENT_ID = "22222222-2222-4222-8222-222222222229";
const CREATOR_ID = "22222222-2222-4222-8222-222222222222";
const DIV_INFRA_ID = "33333333-3333-4333-8333-333333333331";
const ORIGIN = "http://localhost:5173";

const ACTORS: Record<string, Actor> = {
  agent: {
    userId: AGENT_ID,
    roleId: "44444444-4444-4444-8444-444444444443",
    roleName: "Agent",
    divisionId: DIV_INFRA_ID,
    permissions: new Set(["ticket.update"]),
  },
  "other-agent": {
    userId: OTHER_AGENT_ID,
    roleId: "44444444-4444-4444-8444-444444444443",
    roleName: "Agent",
    divisionId: DIV_INFRA_ID,
    permissions: new Set(["ticket.update"]),
  },
  creator: {
    userId: CREATOR_ID,
    roleId: "44444444-4444-4444-8444-444444444444",
    roleName: "User",
    divisionId: "33333333-3333-4333-8333-333333333332",
    permissions: new Set(["ticket.update"]),
  },
};

function createPendingHarness(
  initialStatus: TicketDto["status"] = "In Progress",
  options?: { simulateConflict?: boolean },
) {
  let ticket: TicketDto = {
    id: TICKET_ID,
    code: "TKT-20260205-0001",
    title: "Issue Deployment Sistem X",
    description: "Error XXX",
    status: initialStatus,
    priority: "High",
    category: { id: "55555555-5555-4555-8555-555555555551", name: "Project Issue" },
    project: null,
    destinationDivision: { id: DIV_INFRA_ID, name: "Infrastructure" },
    createdBy: { id: CREATOR_ID, name: "Engineer", username: "eng" },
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

  const repository: TicketPendingRepository = {
    async runInTransaction(fn) {
      return fn({} as DbExecutor);
    },
    async findTicketDtoById(id) {
      return id === TICKET_ID ? { ...ticket } : null;
    },
    async conditionalMarkPending(id, input, now) {
      if (options?.simulateConflict || id !== TICKET_ID || ticket.status !== "In Progress") {
        return false;
      }
      ticket = {
        ...ticket,
        status: "Pending",
        pending: {
          estimate: input.estimate,
          range: input.range,
          reason: input.reason,
          pendingAt: now.toISOString(),
        },
        updatedAt: now.toISOString(),
      };
      return true;
    },
    async conditionalResume(id, now) {
      if (options?.simulateConflict || id !== TICKET_ID || ticket.status !== "Pending") {
        return false;
      }
      ticket = { ...ticket, status: "In Progress", updatedAt: now.toISOString() };
      return true;
    },
  };

  const service = createTicketPendingService({
    repository,
    notifyUsers: async (rows) => {
      notifications.push(...rows);
    },
    recordAudit: async (entry) => {
      audits.push(entry);
    },
    emitStatusChanged: async () => {},
    now: () => new Date("2026-02-05T02:00:00.000Z"),
  });

  const app = new Elysia()
    .onError({ as: "global" }, ({ code, error, set }) => {
      const mapped = buildErrorResponse(code, error, createRequestId());
      set.status = mapped.status;
      return mapped.body;
    })
    .use(createTicketPendingRoutes(service, async (token) => ACTORS[token] ?? null));

  return { app, notifications, audits };
}

describe("US-21 Ticket Pending and Resume API", () => {
  it("transitions In Progress -> Pending with estimate/range/reason, notifies creator, and resumes Pending -> In Progress preserving history (AC-21.01, AC-21.02, AC-21.03, AC-21.04)", async () => {
    const { app, notifications, audits } = createPendingHarness("In Progress");
    const headers = {
      cookie: `${SESSION_COOKIE_NAME}=agent`,
      origin: ORIGIN,
      "content-type": "application/json",
    };

    const pendingRes = await app.handle(
      new Request(`http://localhost/api/v1/tickets/${TICKET_ID}/pending`, {
        method: "POST",
        headers,
        body: JSON.stringify({
          estimate: 2,
          range: "Days",
          reason: "Mempelajari dan menunggu konfirmasi abc",
        }),
      }),
    );
    expect(pendingRes.status).toBe(200);
    const pendingBody = (await pendingRes.json()) as { data: TicketDto };
    expect(pendingBody.data.status).toBe("Pending");
    expect(pendingBody.data.pending?.estimate).toBe(2);
    expect(pendingBody.data.pending?.range).toBe("Days");
    expect(notifications).toHaveLength(1);
    expect(notifications[0]?.type).toBe("ticket_pending");

    const resumeRes = await app.handle(
      new Request(`http://localhost/api/v1/tickets/${TICKET_ID}/resume`, {
        method: "POST",
        headers,
      }),
    );
    expect(resumeRes.status).toBe(200);
    const resumeBody = (await resumeRes.json()) as { data: TicketDto };
    expect(resumeBody.data.status).toBe("In Progress");
    expect(resumeBody.data.pending?.reason).toBe("Mempelajari dan menunggu konfirmasi abc");
    expect(audits).toHaveLength(2);
  });

  it("rejects pending from non-In-Progress status and forbids creator from marking pending (AC-21.01, AC-21.04)", async () => {
    const { app } = createPendingHarness("Open");

    const badState = await app.handle(
      new Request(`http://localhost/api/v1/tickets/${TICKET_ID}/pending`, {
        method: "POST",
        headers: {
          cookie: `${SESSION_COOKIE_NAME}=agent`,
          origin: ORIGIN,
          "content-type": "application/json",
        },
        body: JSON.stringify({ estimate: 1, range: "Hours", reason: "Menunggu info" }),
      }),
    );
    expect(badState.status).toBe(422);
    expect(((await badState.json()) as { error: { code: string } }).error.code).toBe(
      ERROR_CODES.INVALID_TRANSITION,
    );

    const { app: inProgApp } = createPendingHarness("In Progress");
    const forbidden = await inProgApp.handle(
      new Request(`http://localhost/api/v1/tickets/${TICKET_ID}/pending`, {
        method: "POST",
        headers: {
          cookie: `${SESSION_COOKIE_NAME}=creator`,
          origin: ORIGIN,
          "content-type": "application/json",
        },
        body: JSON.stringify({ estimate: 1, range: "Hours", reason: "Menunggu info" }),
      }),
    );
    expect(forbidden.status).toBe(403);
  });

  it("rejects whitespace-only and invalid pending payloads with 422 VALIDATION_ERROR and zero side effects (AC-21.02)", async () => {
    const { app, notifications, audits } = createPendingHarness("In Progress");
    const headers = {
      cookie: `${SESSION_COOKIE_NAME}=agent`,
      origin: ORIGIN,
      "content-type": "application/json",
    };

    const invalidPayloads: unknown[] = [
      { estimate: 1, range: "Hours", reason: "   " },
      { estimate: 1, range: "Hours", reason: "  ab " },
      { estimate: 0, range: "Hours", reason: "Menunggu info" },
      { estimate: 1, range: "Months", reason: "Menunggu info" },
      { estimate: 1, range: "Hours", reason: "x".repeat(1001) },
    ];

    for (const payload of invalidPayloads) {
      const res = await app.handle(
        new Request(`http://localhost/api/v1/tickets/${TICKET_ID}/pending`, {
          method: "POST",
          headers,
          body: JSON.stringify(payload),
        }),
      );
      expect(res.status).toBe(422);
      expect(((await res.json()) as { error: { code: string } }).error.code).toBe(
        ERROR_CODES.VALIDATION_ERROR,
      );
    }
    expect(notifications).toHaveLength(0);
    expect(audits).toHaveLength(0);
  });

  it("returns 404 NOT_FOUND for missing or out-of-scope tickets on pending and resume (AC-21.01, AC-21.04)", async () => {
    const { app } = createPendingHarness("In Progress");
    const validBody = JSON.stringify({ estimate: 1, range: "Hours", reason: "Menunggu info" });

    const missingPending = await app.handle(
      new Request(`http://localhost/api/v1/tickets/${MISSING_TICKET_ID}/pending`, {
        method: "POST",
        headers: {
          cookie: `${SESSION_COOKIE_NAME}=agent`,
          origin: ORIGIN,
          "content-type": "application/json",
        },
        body: validBody,
      }),
    );
    expect(missingPending.status).toBe(404);
    expect(((await missingPending.json()) as { error: { code: string } }).error.code).toBe(
      ERROR_CODES.NOT_FOUND,
    );

    const outOfScopePending = await app.handle(
      new Request(`http://localhost/api/v1/tickets/${TICKET_ID}/pending`, {
        method: "POST",
        headers: {
          cookie: `${SESSION_COOKIE_NAME}=other-agent`,
          origin: ORIGIN,
          "content-type": "application/json",
        },
        body: validBody,
      }),
    );
    expect(outOfScopePending.status).toBe(404);

    const { app: pendingApp } = createPendingHarness("Pending");
    const missingResume = await pendingApp.handle(
      new Request(`http://localhost/api/v1/tickets/${MISSING_TICKET_ID}/resume`, {
        method: "POST",
        headers: { cookie: `${SESSION_COOKIE_NAME}=agent`, origin: ORIGIN },
      }),
    );
    expect(missingResume.status).toBe(404);

    const outOfScopeResume = await pendingApp.handle(
      new Request(`http://localhost/api/v1/tickets/${TICKET_ID}/resume`, {
        method: "POST",
        headers: { cookie: `${SESSION_COOKIE_NAME}=other-agent`, origin: ORIGIN },
      }),
    );
    expect(outOfScopeResume.status).toBe(404);
  });

  it("returns 409 CONFLICT on concurrent status change for pending and resume with zero side effects (AC-21.02, AC-21.04)", async () => {
    const pendingConflict = createPendingHarness("In Progress", { simulateConflict: true });
    const resPending = await pendingConflict.app.handle(
      new Request(`http://localhost/api/v1/tickets/${TICKET_ID}/pending`, {
        method: "POST",
        headers: {
          cookie: `${SESSION_COOKIE_NAME}=agent`,
          origin: ORIGIN,
          "content-type": "application/json",
        },
        body: JSON.stringify({ estimate: 1, range: "Hours", reason: "Menunggu info" }),
      }),
    );
    expect(resPending.status).toBe(409);
    expect(((await resPending.json()) as { error: { code: string } }).error.code).toBe(
      ERROR_CODES.CONFLICT,
    );
    expect(pendingConflict.notifications).toHaveLength(0);
    expect(pendingConflict.audits).toHaveLength(0);

    const resumeConflict = createPendingHarness("Pending", { simulateConflict: true });
    const resResume = await resumeConflict.app.handle(
      new Request(`http://localhost/api/v1/tickets/${TICKET_ID}/resume`, {
        method: "POST",
        headers: { cookie: `${SESSION_COOKIE_NAME}=agent`, origin: ORIGIN },
      }),
    );
    expect(resResume.status).toBe(409);
    expect(((await resResume.json()) as { error: { code: string } }).error.code).toBe(
      ERROR_CODES.CONFLICT,
    );
    expect(resumeConflict.audits).toHaveLength(0);
  });
});
