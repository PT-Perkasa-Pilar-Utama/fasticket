import { describe, expect, it } from "bun:test";
import { ERROR_CODES, type TicketDto } from "@fasticket/shared";
import { Elysia } from "elysia";
import type { Actor } from "../../shared/auth";
import { buildErrorResponse } from "../../shared/error-handler";
import { createRequestId } from "../../shared/http";
import type { RecordAuditInput } from "../audit/service";
import { createTicketPriorityRoutes } from "./priority-routes";
import { createTicketPriorityService, type TicketPriorityRepository } from "./priority-service";

const TICKET_ID = "77777777-7777-4777-8777-000000000001";
const HEAD_INFRA_ID = "22222222-2222-4222-8222-222222222221";
const AGENT_INFRA_ID = "22222222-2222-4222-8222-222222222222";
const DIV_INFRA_ID = "44444444-4444-4444-8444-444444444441";
const ALLOWED_ORIGIN = "http://localhost:5173";

function createPriorityHarness(initialStatus: TicketDto["status"] = "Acknowledged") {
  const store = new Map<string, TicketDto>([
    [
      TICKET_ID,
      {
        id: TICKET_ID,
        code: "TKT-20260205-0001",
        title: "Issue Deployment Sistem X",
        description: "Error XXX",
        status: initialStatus,
        priority: "Medium",
        category: { id: "33333333-3333-4333-8333-333333333331", name: "Project Issue" },
        project: null,
        destinationDivision: { id: DIV_INFRA_ID, name: "Infrastructure" },
        createdBy: { id: "22222222-2222-4222-8222-222222222223", name: "User", username: "user" },
        assignee: { id: AGENT_INFRA_ID, name: "Agent", username: "agent" },
        pending: null,
        attachmentCount: 0,
        commentCount: 0,
        acknowledgedAt: null,
        fixedAt: null,
        doneAt: null,
        createdAt: "2026-02-05T03:00:00.000Z",
        updatedAt: "2026-02-05T03:00:00.000Z",
      },
    ],
  ]);

  const auditEvents: RecordAuditInput[] = [];

  const repository: TicketPriorityRepository = {
    async runInTransaction(fn) {
      return fn({} as never);
    },
    async findTicketDtoById(id) {
      return store.get(id) ?? null;
    },
    async updatePriorityIfNotDone(id, priority, updatedAt) {
      const current = store.get(id);
      if (!current || current.status === "Done") return false;
      store.set(id, { ...current, priority, updatedAt: updatedAt.toISOString() });
      return true;
    },
  };

  const service = createTicketPriorityService({
    repository,
    recordAudit: async (event) => {
      auditEvents.push(event);
    },
    now: () => new Date("2026-02-05T05:00:00.000Z"),
  });

  const actors = new Map<string, Actor>([
    [
      "head-infra",
      {
        userId: HEAD_INFRA_ID,
        roleId: "r-head",
        roleName: "Head of Division",
        divisionId: DIV_INFRA_ID,
        permissions: new Set(["ticket.set_priority"]),
      },
    ],
    [
      "agent-infra",
      {
        userId: AGENT_INFRA_ID,
        roleId: "r-agent",
        roleName: "Agent",
        divisionId: DIV_INFRA_ID,
        permissions: new Set(["ticket.read"]),
      },
    ],
  ]);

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
    .use(createTicketPriorityRoutes(service, async (token) => actors.get(token) ?? null));

  return { testApp, store, auditEvents };
}

describe("US-12 Set Ticket Priority API", () => {
  it("allows destination Head of Division to update priority from default Medium to High and audits (AC-12.01, AC-12.02)", async () => {
    const { testApp, store, auditEvents } = createPriorityHarness("Acknowledged");
    expect(store.get(TICKET_ID)?.priority).toBe("Medium");

    const res = await testApp.handle(
      new Request(`http://localhost/api/v1/tickets/${TICKET_ID}/priority`, {
        method: "POST",
        headers: {
          cookie: "ft_session=head-infra",
          "content-type": "application/json",
          origin: ALLOWED_ORIGIN,
        },
        body: JSON.stringify({ priority: "High" }),
      }),
    );

    expect(res.status).toBe(200);
    const body = (await res.json()) as { data: TicketDto };
    expect(body.data.priority).toBe("High");
    expect(auditEvents[0]?.action).toBe("ticket.priority_changed");
  });

  it("rejects priority change on Done tickets with INVALID_TRANSITION (AC-12.01)", async () => {
    const { testApp } = createPriorityHarness("Done");
    const res = await testApp.handle(
      new Request(`http://localhost/api/v1/tickets/${TICKET_ID}/priority`, {
        method: "POST",
        headers: {
          cookie: "ft_session=head-infra",
          "content-type": "application/json",
          origin: ALLOWED_ORIGIN,
        },
        body: JSON.stringify({ priority: "Urgent" }),
      }),
    );

    expect(res.status).toBe(422);
    const body = (await res.json()) as { error: { code: string } };
    expect(body.error.code).toBe(ERROR_CODES.INVALID_TRANSITION);
  });

  it("forbids Agents without ticket.set_priority permission (AC-12.01)", async () => {
    const { testApp } = createPriorityHarness("In Progress");
    const res = await testApp.handle(
      new Request(`http://localhost/api/v1/tickets/${TICKET_ID}/priority`, {
        method: "POST",
        headers: {
          cookie: "ft_session=agent-infra",
          "content-type": "application/json",
          origin: ALLOWED_ORIGIN,
        },
        body: JSON.stringify({ priority: "High" }),
      }),
    );
    expect(res.status).toBe(403);
  });
});
