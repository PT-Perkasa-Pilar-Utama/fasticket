import type { TicketDto } from "@fasticket/shared";
import { Elysia } from "elysia";
import type { Actor } from "../../shared/auth";
import type { DbExecutor } from "../../shared/db/client";
import { buildErrorResponse } from "../../shared/error-handler";
import { createRequestId, SESSION_COOKIE_NAME } from "../../shared/http";
import type { RecordAuditInput } from "../audit/service";
import type { NotificationInsertRow } from "../notifications/service";
import { createTicketPendingRoutes } from "./pending-routes";
import { createTicketPendingService, type TicketPendingRepository } from "./pending-service";

export const PENDING_TICKET_ID = "77777777-7777-4777-8777-000000000001";
export const MISSING_TICKET_ID = "77777777-7777-4777-8777-000000000099";
const AGENT_ID = "22222222-2222-4222-8222-222222222221";
const OTHER_AGENT_ID = "22222222-2222-4222-8222-222222222229";
const CREATOR_ID = "22222222-2222-4222-8222-222222222222";
const DIV_INFRA_ID = "33333333-3333-4333-8333-333333333331";
export const PENDING_ORIGIN = "http://localhost:5173";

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

export function pendingJsonHeaders(actorToken: "agent" | "other-agent" | "creator") {
  return {
    cookie: `${SESSION_COOKIE_NAME}=${actorToken}`,
    origin: PENDING_ORIGIN,
    "content-type": "application/json",
  };
}

export function createPendingHarness(
  initialStatus: TicketDto["status"] = "In Progress",
  options?: { simulateConflict?: boolean; pending?: TicketDto["pending"] },
) {
  let ticket: TicketDto = {
    id: PENDING_TICKET_ID,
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
    pending: options?.pending ?? null,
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
      return id === PENDING_TICKET_ID ? { ...ticket } : null;
    },
    async conditionalMarkPending(id, input, now) {
      if (
        options?.simulateConflict ||
        id !== PENDING_TICKET_ID ||
        ticket.status !== "In Progress"
      ) {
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
      if (options?.simulateConflict || id !== PENDING_TICKET_ID || ticket.status !== "Pending") {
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
