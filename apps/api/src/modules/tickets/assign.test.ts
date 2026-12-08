import { describe, expect, it } from "bun:test";
import { ERROR_CODES, type TicketDto } from "@fasticket/shared";
import { Elysia } from "elysia";
import type { Actor } from "../../shared/auth";
import { buildErrorResponse } from "../../shared/error-handler";
import { createRequestId } from "../../shared/http";
import type { RecordAuditInput } from "../audit/service";
import type { NotificationInsertRow } from "../notifications/service";
import { createTicketAssignRoutes } from "./assign-routes";
import { createTicketAssignService, type TicketAssignRepository } from "./assign-service";

const TICKET_ID = "77777777-7777-4777-8777-000000000001";
const HEAD_INFRA_ID = "22222222-2222-4222-8222-222222222221";
const AGENT_TATANG_ID = "22222222-2222-4222-8222-222222222222";
const OTHER_DIV_AGENT_ID = "22222222-2222-4222-8222-222222222228";
const CREATOR_ID = "22222222-2222-4222-8222-222222222223";
const DIV_INFRA_ID = "44444444-4444-4444-8444-444444444441";
const ALLOWED_ORIGIN = "http://localhost:5173";

function createAssignHarness(initialStatus: TicketDto["status"] = "Acknowledged") {
  const store = new Map<string, TicketDto>([
    [
      TICKET_ID,
      {
        id: TICKET_ID,
        code: "TKT-20260205-0001",
        title: "Issue Deployment Sistem X",
        description: "Error XXX",
        status: initialStatus,
        priority: "High",
        category: { id: "33333333-3333-4333-8333-333333333331", name: "Project Issue" },
        project: null,
        destinationDivision: { id: DIV_INFRA_ID, name: "Infrastructure" },
        createdBy: { id: CREATOR_ID, name: "User HR", username: "user.hr" },
        assignee: null,
        pending: null,
        attachmentCount: 0,
        commentCount: 0,
        acknowledgedAt: "2026-02-05T04:00:00.000Z",
        fixedAt: null,
        doneAt: null,
        createdAt: "2026-02-05T03:00:00.000Z",
        updatedAt: "2026-02-05T04:00:00.000Z",
      },
    ],
  ]);

  const notificationsStore: NotificationInsertRow[] = [];
  const auditEvents: RecordAuditInput[] = [];

  const repository: TicketAssignRepository = {
    async runInTransaction(fn) {
      return fn({} as never);
    },
    async findTicketDtoById(id) {
      return store.get(id) ?? null;
    },
    async conditionalAssign(id, fromStatus, toStatus, assigneeId, updatedAt) {
      const current = store.get(id);
      if (!current || current.status !== fromStatus) return false;
      store.set(id, {
        ...current,
        status: toStatus,
        assignee: { id: assigneeId, name: "Tatang", username: "tatang" },
        updatedAt: updatedAt.toISOString(),
      });
      return true;
    },
  };

  const service = createTicketAssignService({
    repository,
    findActiveAgentInDivision: async (userId, divisionId) =>
      userId === AGENT_TATANG_ID && divisionId === DIV_INFRA_ID
        ? { id: AGENT_TATANG_ID, name: "Tatang", username: "tatang" }
        : null,
    notifyUsers: async (rows) => {
      notificationsStore.push(...rows);
    },
    recordAudit: async (event) => {
      auditEvents.push(event);
    },
    emitAssigned: async () => {},
    now: () => new Date("2026-02-05T05:00:00.000Z"),
  });

  const headActor: Actor = {
    userId: HEAD_INFRA_ID,
    roleId: "r-head",
    roleName: "Head of Division",
    divisionId: DIV_INFRA_ID,
    permissions: new Set(["ticket.assign_member"]),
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
      createTicketAssignRoutes(service, async (token) =>
        token === "head-infra" ? headActor : null,
      ),
    );

  return { testApp, notificationsStore, auditEvents };
}

describe("US-13 Assign Agent to Ticket API", () => {
  it("assigns an Agent from destination division, moves status to In Progress, notifies agent and creator, and audits (AC-13.01, AC-13.02)", async () => {
    const { testApp, notificationsStore, auditEvents } = createAssignHarness("Acknowledged");

    const res = await testApp.handle(
      new Request(`http://localhost/api/v1/tickets/${TICKET_ID}/assign`, {
        method: "POST",
        headers: {
          cookie: "ft_session=head-infra",
          "content-type": "application/json",
          origin: ALLOWED_ORIGIN,
        },
        body: JSON.stringify({ assigneeId: AGENT_TATANG_ID }),
      }),
    );

    expect(res.status).toBe(200);
    const body = (await res.json()) as { data: TicketDto };
    expect(body.data.status).toBe("In Progress");
    expect(body.data.assignee?.name).toBe("Tatang");
    expect(notificationsStore.map((n) => n.userId)).toEqual([AGENT_TATANG_ID, CREATOR_ID]);
    expect(auditEvents.map((e) => e.action)).toEqual(["ticket.assigned", "ticket.status_changed"]);
  });

  it("rejects assigning an Agent outside the destination division with VALIDATION_ERROR (AC-13.01)", async () => {
    const { testApp } = createAssignHarness("Acknowledged");

    const res = await testApp.handle(
      new Request(`http://localhost/api/v1/tickets/${TICKET_ID}/assign`, {
        method: "POST",
        headers: {
          cookie: "ft_session=head-infra",
          "content-type": "application/json",
          origin: ALLOWED_ORIGIN,
        },
        body: JSON.stringify({ assigneeId: OTHER_DIV_AGENT_ID }),
      }),
    );

    expect(res.status).toBe(422);
    const body = (await res.json()) as { error: { code: string } };
    expect(body.error.code).toBe(ERROR_CODES.VALIDATION_ERROR);
  });

  it("rejects assigning a ticket that is still Open with INVALID_TRANSITION (AC-13.02)", async () => {
    const { testApp } = createAssignHarness("Open");

    const res = await testApp.handle(
      new Request(`http://localhost/api/v1/tickets/${TICKET_ID}/assign`, {
        method: "POST",
        headers: {
          cookie: "ft_session=head-infra",
          "content-type": "application/json",
          origin: ALLOWED_ORIGIN,
        },
        body: JSON.stringify({ assigneeId: AGENT_TATANG_ID }),
      }),
    );

    expect(res.status).toBe(422);
    const body = (await res.json()) as { error: { code: string } };
    expect(body.error.code).toBe(ERROR_CODES.INVALID_TRANSITION);
  });
});
