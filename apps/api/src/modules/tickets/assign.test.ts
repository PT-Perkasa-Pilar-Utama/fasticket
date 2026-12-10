import { describe, expect, it } from "bun:test";
import {
  ERROR_CODES,
  TICKET_ASSIGNEE_OPTIONS_MAX,
  type TicketAssigneeOption,
  type TicketDto,
} from "@fasticket/shared";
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
const AGENT_ANDI_ID = "22222222-2222-4222-8222-222222222224";
const OTHER_DIV_AGENT_ID = "22222222-2222-4222-8222-222222222228";
const OTHER_HEAD_ID = "22222222-2222-4222-8222-222222222229";
const ADMIN_ID = "22222222-2222-4222-8222-222222222220";
const CREATOR_ID = "22222222-2222-4222-8222-222222222223";
const DIV_INFRA_ID = "44444444-4444-4444-8444-444444444441";
const DIV_HR_ID = "44444444-4444-4444-8444-444444444442";
const ALLOWED_ORIGIN = "http://localhost:5173";

function createAssignHarness(
  initialStatus: TicketDto["status"] = "Acknowledged",
  options?: { agents?: TicketAssigneeOption[]; createdById?: string },
) {
  const agents = options?.agents ?? [
    { id: AGENT_ANDI_ID, name: "Andi" },
    { id: AGENT_TATANG_ID, name: "Tatang" },
  ];
  const createdById = options?.createdById ?? CREATOR_ID;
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
        createdBy: { id: createdById, name: "User HR", username: "user.hr" },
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
  const recordedListLimits: Array<number | undefined> = [];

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
    listActiveAgentsInDivision: async (divisionId, _tx, limit) => {
      recordedListLimits.push(limit);
      return divisionId === DIV_INFRA_ID ? agents.slice(0, limit ?? agents.length) : [];
    },
    notifyUsers: async (rows) => {
      notificationsStore.push(...rows);
    },
    recordAudit: async (event) => {
      auditEvents.push(event);
    },
    emitAssigned: async () => {},
    now: () => new Date("2026-02-05T05:00:00.000Z"),
  });

  const actors: Record<string, Actor> = {
    "head-infra": {
      userId: HEAD_INFRA_ID,
      roleId: "r-head",
      roleName: "Head of Division",
      divisionId: DIV_INFRA_ID,
      permissions: new Set(["ticket.assign_member"]),
    },
    admin: {
      userId: ADMIN_ID,
      roleId: "r-admin",
      roleName: "Admin",
      divisionId: DIV_HR_ID,
      permissions: new Set(["ticket.assign_member"]),
    },
    "other-head": {
      userId: OTHER_HEAD_ID,
      roleId: "r-head",
      roleName: "Head of Division",
      divisionId: DIV_HR_ID,
      permissions: new Set(["ticket.assign_member"]),
    },
    user: {
      userId: CREATOR_ID,
      roleId: "r-user",
      roleName: "User",
      divisionId: DIV_HR_ID,
      permissions: new Set(["ticket.read"]),
    },
    agent: {
      userId: AGENT_TATANG_ID,
      roleId: "r-agent",
      roleName: "Agent",
      divisionId: DIV_INFRA_ID,
      permissions: new Set(["ticket.read"]),
    },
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
    .use(createTicketAssignRoutes(service, async (token) => actors[token] ?? null));

  return { testApp, notificationsStore, auditEvents, recordedListLimits };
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

  it("lists active destination Agents for Head of Division (without user.read) and Admin, or empty when none qualify (AC-13.01)", async () => {
    const { testApp, recordedListLimits } = createAssignHarness("Open");
    const headRes = await testApp.handle(
      new Request(`http://localhost/api/v1/tickets/${TICKET_ID}/assignees`, {
        headers: { cookie: "ft_session=head-infra" },
      }),
    );
    expect(headRes.status).toBe(200);
    expect(recordedListLimits).toEqual([TICKET_ASSIGNEE_OPTIONS_MAX]);
    const headBody = (await headRes.json()) as { data: TicketAssigneeOption[] };
    expect(headBody.data).toEqual([
      { id: AGENT_ANDI_ID, name: "Andi" },
      { id: AGENT_TATANG_ID, name: "Tatang" },
    ]);
    expect(Object.keys(headBody.data[0] ?? {})).toEqual(["id", "name"]);

    const adminRes = await testApp.handle(
      new Request(`http://localhost/api/v1/tickets/${TICKET_ID}/assignees`, {
        headers: { cookie: "ft_session=admin" },
      }),
    );
    expect(adminRes.status).toBe(200);

    const emptyHarness = createAssignHarness("Acknowledged", { agents: [] });
    const emptyRes = await emptyHarness.testApp.handle(
      new Request(`http://localhost/api/v1/tickets/${TICKET_ID}/assignees`, {
        headers: { cookie: "ft_session=head-infra" },
      }),
    );
    expect(emptyRes.status).toBe(200);
    expect(((await emptyRes.json()) as { data: TicketAssigneeOption[] }).data).toEqual([]);
  });

  it("enforces ticket.assign_member, row scope (404), and destination-Head/Admin guard (403) on GET /assignees (AC-13.01)", async () => {
    const { testApp } = createAssignHarness("Acknowledged");
    for (const token of ["user", "agent"]) {
      const res = await testApp.handle(
        new Request(`http://localhost/api/v1/tickets/${TICKET_ID}/assignees`, {
          headers: { cookie: `ft_session=${token}` },
        }),
      );
      expect(res.status).toBe(403);
      expect(((await res.json()) as { error: { code: string } }).error.code).toBe(
        ERROR_CODES.FORBIDDEN,
      );
    }

    const invisibleRes = await testApp.handle(
      new Request(`http://localhost/api/v1/tickets/${TICKET_ID}/assignees`, {
        headers: { cookie: "ft_session=other-head" },
      }),
    );
    expect(invisibleRes.status).toBe(404);
    expect(((await invisibleRes.json()) as { error: { code: string } }).error.code).toBe(
      ERROR_CODES.NOT_FOUND,
    );

    const creatorHeadHarness = createAssignHarness("Acknowledged", { createdById: OTHER_HEAD_ID });
    const visibleForbidden = await creatorHeadHarness.testApp.handle(
      new Request(`http://localhost/api/v1/tickets/${TICKET_ID}/assignees`, {
        headers: { cookie: "ft_session=other-head" },
      }),
    );
    expect(visibleForbidden.status).toBe(403);
    expect(((await visibleForbidden.json()) as { error: { code: string } }).error.code).toBe(
      ERROR_CODES.FORBIDDEN,
    );
  });
});
