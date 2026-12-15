import { describe, expect, it } from "bun:test";
import { ERROR_CODES, type TicketDto } from "@fasticket/shared";
import { Elysia } from "elysia";
import type { Actor } from "../../shared/auth";
import { buildErrorResponse } from "../../shared/error-handler";
import { createRequestId } from "../../shared/http";
import { createMemoryAttachmentStore } from "./attachment-store";
import { createTicketDetailRoutes } from "./detail-routes";
import {
  type AttachmentRecord,
  createTicketDetailService,
  type TicketDetailRepository,
} from "./detail-service";

const EMAIL_TICKET_ID = "77777777-7777-4777-8777-000000000001";
const PROJECT_TICKET_ID = "77777777-7777-4777-8777-000000000002";
const ATTACHMENT_ID = "88888888-8888-4888-8888-000000000001";
const USER_HR_ID = "22222222-2222-4222-8222-222222222223";
const OTHER_USER_ID = "22222222-2222-4222-8222-222222222229";
const HEAD_INFRA_ID = "22222222-2222-4222-8222-222222222221";
const AGENT_INFRA_ID = "22222222-2222-4222-8222-222222222222";
const DIV_INFRA_ID = "44444444-4444-4444-8444-444444444441";
const DIV_HR_ID = "44444444-4444-4444-8444-444444444442";

function createDetailRoutesHarness() {
  const emailTicket: TicketDto = {
    id: EMAIL_TICKET_ID,
    code: "TKT-20260205-0001",
    title: "Pembuatan Email PPU",
    description: "Pembuatan email baru untuk karyawan HR",
    status: "Open",
    priority: "Medium",
    category: { id: "33333333-3333-4333-8333-333333333331", name: "New Email Creation" },
    project: null,
    destinationDivision: { id: DIV_INFRA_ID, name: "Infrastructure" },
    createdBy: { id: USER_HR_ID, name: "User HR", username: "user.hr" },
    assignee: null,
    pending: null,
    attachmentCount: 0,
    commentCount: 0,
    acknowledgedAt: null,
    fixedAt: null,
    doneAt: null,
    createdAt: "2026-02-05T03:00:00.000Z",
    updatedAt: "2026-02-05T03:00:00.000Z",
  };

  const projectIssueTicket: TicketDto = {
    id: PROJECT_TICKET_ID,
    code: "TKT-20260205-0002",
    title: "Issue Deployment Sistem X",
    description: "Error 502 setelah rilis versi terbaru",
    status: "In Progress",
    priority: "High",
    category: { id: "33333333-3333-4333-8333-333333333332", name: "Project Issue" },
    project: { id: "55555555-5555-4555-8555-555555555551", name: "New JFAST" },
    destinationDivision: { id: DIV_INFRA_ID, name: "Infrastructure" },
    createdBy: { id: USER_HR_ID, name: "User HR", username: "user.hr" },
    assignee: { id: AGENT_INFRA_ID, name: "Agent Infra", username: "agent.infra" },
    pending: null,
    attachmentCount: 1,
    commentCount: 2,
    acknowledgedAt: "2026-02-05T03:30:00.000Z",
    fixedAt: null,
    doneAt: null,
    createdAt: "2026-02-05T03:00:00.000Z",
    updatedAt: "2026-02-05T03:30:00.000Z",
  };

  const ticketStore = new Map<string, TicketDto>([
    [EMAIL_TICKET_ID, emailTicket],
    [PROJECT_TICKET_ID, projectIssueTicket],
  ]);

  const attachmentStore = createMemoryAttachmentStore();
  const storageKey = `${PROJECT_TICKET_ID}/error.png`;
  attachmentStore.files.set(storageKey, new Uint8Array([0x89, 0x50, 0x4e, 0x47]));

  const attachmentMeta: AttachmentRecord = {
    id: ATTACHMENT_ID,
    ticketId: PROJECT_TICKET_ID,
    originalName: "Error Aplikasi X.png",
    mimeType: "image/png",
    sizeBytes: 4,
    storageKey,
  };

  const repository: TicketDetailRepository = {
    async runInTransaction(fn) {
      return fn({} as never);
    },
    async findTicketDtoById(id) {
      return ticketStore.get(id) ?? null;
    },
    async conditionalAcknowledge() {
      return false;
    },
    async findAttachmentById(id) {
      return id === ATTACHMENT_ID ? attachmentMeta : null;
    },
    async findAttachmentsByTicketId(ticketId) {
      if (ticketId !== PROJECT_TICKET_ID) return [];
      return [
        {
          id: attachmentMeta.id,
          originalName: attachmentMeta.originalName,
          mimeType: attachmentMeta.mimeType,
          sizeBytes: attachmentMeta.sizeBytes,
        },
      ];
    },
  };

  const service = createTicketDetailService({
    repository,
    attachmentStore,
    recordAudit: async () => {},
    emitStatusChanged: async () => {},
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
        permissions: new Set(["ticket.read"]),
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
        permissions: new Set(["ticket.read"]),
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
    .onError({ as: "global" }, ({ code, error, set }) => {
      const mapped = buildErrorResponse(code, error, createRequestId());
      set.status = mapped.status;
      return mapped.body;
    })
    .use(createTicketDetailRoutes(service, async (token) => actors.get(token) ?? null));

  return { testApp };
}

describe("US-11 Ticket Detail & Attachment Download API", () => {
  it("returns email-creation ticket detail without project for creator User (AC-11.01)", async () => {
    const { testApp } = createDetailRoutesHarness();
    const res = await testApp.handle(
      new Request(`http://localhost/api/v1/tickets/${EMAIL_TICKET_ID}`, {
        headers: { cookie: "ft_session=user-hr" },
      }),
    );
    expect(res.status).toBe(200);
    const body = (await res.json()) as { data: TicketDto };
    expect(body.data.code).toBe("TKT-20260205-0001");
    expect(body.data.project).toBeNull();
    expect(body.data.category.name).toBe("New Email Creation");
    expect(body.data.attachments).toEqual([]);
  });

  it("returns project-issue ticket detail with project and attachment metadata without internal fields (AC-11.02)", async () => {
    const { testApp } = createDetailRoutesHarness();
    const res = await testApp.handle(
      new Request(`http://localhost/api/v1/tickets/${PROJECT_TICKET_ID}`, {
        headers: { cookie: "ft_session=user-hr" },
      }),
    );
    expect(res.status).toBe(200);
    const body = (await res.json()) as { data: TicketDto };
    expect(body.data.code).toBe("TKT-20260205-0002");
    expect(body.data.project?.name).toBe("New JFAST");
    expect(body.data.attachmentCount).toBe(1);
    expect(body.data.attachments).toEqual([
      {
        id: ATTACHMENT_ID,
        originalName: "Error Aplikasi X.png",
        mimeType: "image/png",
        sizeBytes: 4,
      },
    ]);
    const firstAttachment = body.data.attachments?.[0] as Record<string, unknown>;
    expect(Object.keys(firstAttachment).sort()).toEqual([
      "id",
      "mimeType",
      "originalName",
      "sizeBytes",
    ]);
    expect(firstAttachment.storageKey).toBeUndefined();
    expect(firstAttachment.sha256).toBeUndefined();
    expect(body.data.commentCount).toBe(2);
  });

  it("allows destination Head of Division to view unassigned ticket addressed to their division (AC-11.03)", async () => {
    const { testApp } = createDetailRoutesHarness();
    const res = await testApp.handle(
      new Request(`http://localhost/api/v1/tickets/${EMAIL_TICKET_ID}`, {
        headers: { cookie: "ft_session=head-infra" },
      }),
    );
    expect(res.status).toBe(200);
    const body = (await res.json()) as { data: TicketDto };
    expect(body.data.destinationDivision.id).toBe(DIV_INFRA_ID);
    expect(body.data.assignee).toBeNull();
  });

  it("allows assigned Agent to view assigned ticket detail and download attachment (AC-11.10)", async () => {
    const { testApp } = createDetailRoutesHarness();
    const detailRes = await testApp.handle(
      new Request(`http://localhost/api/v1/tickets/${PROJECT_TICKET_ID}`, {
        headers: { cookie: "ft_session=agent-infra" },
      }),
    );
    expect(detailRes.status).toBe(200);
    const detail = (await detailRes.json()) as { data: TicketDto };
    expect(detail.data.assignee?.id).toBe(AGENT_INFRA_ID);

    const downloadRes = await testApp.handle(
      new Request(`http://localhost/api/v1/attachments/${ATTACHMENT_ID}`, {
        headers: { cookie: "ft_session=agent-infra" },
      }),
    );
    expect(downloadRes.status).toBe(200);
    expect(downloadRes.headers.get("content-disposition")).toContain("attachment");
    expect(downloadRes.headers.get("x-content-type-options")).toBe("nosniff");
  });

  it("returns 404 NOT_FOUND for out-of-scope user on detail and attachment download (AC-11.01)", async () => {
    const { testApp } = createDetailRoutesHarness();
    const detailRes = await testApp.handle(
      new Request(`http://localhost/api/v1/tickets/${PROJECT_TICKET_ID}`, {
        headers: { cookie: "ft_session=other-user" },
      }),
    );
    expect(detailRes.status).toBe(404);
    const detailErr = (await detailRes.json()) as { error: { code: string } };
    expect(detailErr.error.code).toBe(ERROR_CODES.NOT_FOUND);

    const attRes = await testApp.handle(
      new Request(`http://localhost/api/v1/attachments/${ATTACHMENT_ID}`, {
        headers: { cookie: "ft_session=other-user" },
      }),
    );
    expect(attRes.status).toBe(404);
  });
});
