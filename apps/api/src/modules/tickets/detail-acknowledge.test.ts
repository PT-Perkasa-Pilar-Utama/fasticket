import { describe, expect, it } from "bun:test";
import { ERROR_CODES, type TicketDto } from "@fasticket/shared";
import { Elysia } from "elysia";
import type { Actor } from "../../shared/auth";
import { buildErrorResponse } from "../../shared/error-handler";
import { createRequestId } from "../../shared/http";
import type { RecordAuditInput } from "../audit/service";
import { createMemoryAttachmentStore } from "./attachment-store";
import { createTicketDetailRoutes } from "./detail-routes";
import {
  type AttachmentRecord,
  createTicketDetailService,
  type TicketDetailRepository,
} from "./detail-service";

const TICKET_ID = "77777777-7777-4777-8777-000000000001";
const ATTACHMENT_ID = "88888888-8888-4888-8888-000000000001";
const USER_HR_ID = "22222222-2222-4222-8222-222222222223";
const OTHER_USER_ID = "22222222-2222-4222-8222-222222222229";
const HEAD_INFRA_ID = "22222222-2222-4222-8222-222222222221";
const AGENT_INFRA_ID = "22222222-2222-4222-8222-222222222222";
const DIV_INFRA_ID = "44444444-4444-4444-8444-444444444441";
const DIV_HR_ID = "44444444-4444-4444-8444-444444444442";
const ALLOWED_ORIGIN = "http://localhost:5173";

function createDetailHarness(initialStatus: TicketDto["status"] = "Open") {
  const ticketStore = new Map<string, TicketDto>([
    [
      TICKET_ID,
      {
        id: TICKET_ID,
        code: "TKT-20260205-0001",
        title: "Pembuatan Email PPU",
        description: "Pembuatan email baru",
        status: initialStatus,
        priority: "Medium",
        category: { id: "33333333-3333-4333-8333-333333333331", name: "New Email Creation" },
        project: { id: "55555555-5555-4555-8555-555555555551", name: "New JFAST" },
        destinationDivision: { id: DIV_INFRA_ID, name: "Infrastructure" },
        createdBy: { id: USER_HR_ID, name: "User HR", username: "user.hr" },
        assignee: { id: AGENT_INFRA_ID, name: "Agent Infra", username: "agent.infra" },
        pending: null,
        attachmentCount: 1,
        commentCount: 0,
        acknowledgedAt: null,
        fixedAt: null,
        doneAt: null,
        createdAt: "2026-02-05T03:00:00.000Z",
        updatedAt: "2026-02-05T03:00:00.000Z",
      },
    ],
  ]);

  const attachmentStore = createMemoryAttachmentStore();
  const storageKey = `${TICKET_ID}/file.png`;
  attachmentStore.files.set(storageKey, new Uint8Array([0x89, 0x50, 0x4e, 0x47]));

  const attachmentMeta: AttachmentRecord = {
    id: ATTACHMENT_ID,
    ticketId: TICKET_ID,
    originalName: "Error Aplikasi X.png",
    mimeType: "image/png",
    sizeBytes: 4,
    storageKey,
  };

  const auditEvents: RecordAuditInput[] = [];
  const emitted: Array<{ ticketId: string; from: string; to: string }> = [];

  const repository: TicketDetailRepository = {
    async runInTransaction(fn) {
      return fn({} as never);
    },
    async findTicketDtoById(id) {
      return ticketStore.get(id) ?? null;
    },
    async conditionalAcknowledge(id, fromStatus, toStatus, acknowledgedAt) {
      const current = ticketStore.get(id);
      if (!current || current.status !== fromStatus) return false;
      ticketStore.set(id, {
        ...current,
        status: toStatus,
        acknowledgedAt: acknowledgedAt.toISOString(),
        updatedAt: acknowledgedAt.toISOString(),
      });
      return true;
    },
    async findAttachmentById(id) {
      return id === ATTACHMENT_ID ? attachmentMeta : null;
    },
  };

  const service = createTicketDetailService({
    repository,
    attachmentStore,
    recordAudit: async (event) => {
      auditEvents.push(event);
    },
    emitStatusChanged: async (payload) => {
      emitted.push(payload);
    },
    now: () => new Date("2026-02-05T04:00:00.000Z"),
  });

  const actors = new Map<string, Actor>([
    [
      "user-hr",
      {
        userId: USER_HR_ID,
        roleId: "r-user",
        roleName: "User",
        divisionId: DIV_HR_ID,
        permissions: new Set(["ticket.read", "ticket.update"]),
      },
    ],
    [
      "other-user",
      {
        userId: OTHER_USER_ID,
        roleId: "r-user",
        roleName: "User",
        divisionId: DIV_HR_ID,
        permissions: new Set(["ticket.read"]),
      },
    ],
    [
      "head-infra",
      {
        userId: HEAD_INFRA_ID,
        roleId: "r-head",
        roleName: "Head of Division",
        divisionId: DIV_INFRA_ID,
        permissions: new Set(["ticket.read", "ticket.update"]),
      },
    ],
    [
      "agent-infra",
      {
        userId: AGENT_INFRA_ID,
        roleId: "r-agent",
        roleName: "Agent",
        divisionId: DIV_INFRA_ID,
        permissions: new Set(["ticket.read", "ticket.update"]),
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
    .use(createTicketDetailRoutes(service, async (token) => actors.get(token) ?? null));

  return { testApp, auditEvents, emitted };
}

describe("US-11 Ticket Detail, Acknowledge, and Attachment Download API", () => {
  it("returns full ticket detail for creator, destination Head of Division, and assigned Agent (AC-11.01, AC-11.02, AC-11.03, AC-11.10)", async () => {
    const { testApp } = createDetailHarness();

    for (const token of ["user-hr", "head-infra", "agent-infra"]) {
      const res = await testApp.handle(
        new Request(`http://localhost/api/v1/tickets/${TICKET_ID}`, {
          headers: { cookie: `ft_session=${token}` },
        }),
      );
      expect(res.status).toBe(200);
      const body = (await res.json()) as { data: TicketDto };
      expect(body.data.code).toBe("TKT-20260205-0001");
      expect(body.data.project?.name).toBe("New JFAST");
      expect(body.data.attachmentCount).toBe(1);
      expect(body.data.status).toBe("Open");
    }
  });

  it("returns 404 NOT_FOUND for out-of-scope ticket detail and attachment download (AC-11.01, AC-11.02)", async () => {
    const { testApp } = createDetailHarness();

    const detailRes = await testApp.handle(
      new Request(`http://localhost/api/v1/tickets/${TICKET_ID}`, {
        headers: { cookie: "ft_session=other-user" },
      }),
    );
    expect(detailRes.status).toBe(404);

    const attRes = await testApp.handle(
      new Request(`http://localhost/api/v1/attachments/${ATTACHMENT_ID}`, {
        headers: { cookie: "ft_session=other-user" },
      }),
    );
    expect(attRes.status).toBe(404);
  });

  it("downloads attachment with safe headers when actor is in scope (AC-11.02, AC-11.10)", async () => {
    const { testApp } = createDetailHarness();

    const res = await testApp.handle(
      new Request(`http://localhost/api/v1/attachments/${ATTACHMENT_ID}`, {
        headers: { cookie: "ft_session=agent-infra" },
      }),
    );
    expect(res.status).toBe(200);
    expect(res.headers.get("content-type")).toBe("image/png");
    expect(res.headers.get("content-disposition")).toBe(
      'attachment; filename="Error Aplikasi X.png"',
    );
    expect(res.headers.get("x-content-type-options")).toBe("nosniff");
    expect(res.headers.get("cache-control")).toBe("private, no-store");
  });

  it("moves Open ticket to Acknowledged when destination Head acknowledges, and is idempotent (AC-11.04)", async () => {
    const { testApp, auditEvents, emitted } = createDetailHarness("Open");

    const first = await testApp.handle(
      new Request(`http://localhost/api/v1/tickets/${TICKET_ID}/acknowledge`, {
        method: "POST",
        headers: { cookie: "ft_session=head-infra", origin: ALLOWED_ORIGIN },
      }),
    );
    expect(first.status).toBe(200);
    const body1 = (await first.json()) as { data: TicketDto };
    expect(body1.data.status).toBe("Acknowledged");
    expect(body1.data.acknowledgedAt).toBe("2026-02-05T04:00:00.000Z");
    expect(auditEvents).toHaveLength(1);
    expect(emitted).toHaveLength(1);

    const second = await testApp.handle(
      new Request(`http://localhost/api/v1/tickets/${TICKET_ID}/acknowledge`, {
        method: "POST",
        headers: { cookie: "ft_session=head-infra", origin: ALLOWED_ORIGIN },
      }),
    );
    expect(second.status).toBe(200);
    expect(auditEvents).toHaveLength(1);
  });

  it("rejects acknowledge from non-head actor and rejects illegal transitions (AC-11.04)", async () => {
    const { testApp } = createDetailHarness("Open");
    const forbidden = await testApp.handle(
      new Request(`http://localhost/api/v1/tickets/${TICKET_ID}/acknowledge`, {
        method: "POST",
        headers: { cookie: "ft_session=user-hr", origin: ALLOWED_ORIGIN },
      }),
    );
    expect(forbidden.status).toBe(403);

    const { testApp: doneApp } = createDetailHarness("Done");
    const illegal = await doneApp.handle(
      new Request(`http://localhost/api/v1/tickets/${TICKET_ID}/acknowledge`, {
        method: "POST",
        headers: { cookie: "ft_session=head-infra", origin: ALLOWED_ORIGIN },
      }),
    );
    expect(illegal.status).toBe(422);
    const body = (await illegal.json()) as { error: { code: string } };
    expect(body.error.code).toBe(ERROR_CODES.INVALID_TRANSITION);
  });
});
