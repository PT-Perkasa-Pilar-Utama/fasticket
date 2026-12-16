import type { TicketDto } from "@fasticket/shared";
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

export const EMAIL_TICKET_ID = "77777777-7777-4777-8777-000000000001";
export const PROJECT_TICKET_ID = "77777777-7777-4777-8777-000000000002";
export const ATTACHMENT_ID = "88888888-8888-4888-8888-000000000001";
export const USER_HR_ID = "22222222-2222-4222-8222-222222222223";
export const OTHER_USER_ID = "22222222-2222-4222-8222-222222222229";
export const HEAD_INFRA_ID = "22222222-2222-4222-8222-222222222221";
export const AGENT_INFRA_ID = "22222222-2222-4222-8222-222222222222";
export const DIV_INFRA_ID = "44444444-4444-4444-8444-444444444441";
export const DIV_HR_ID = "44444444-4444-4444-8444-444444444442";

export function createDetailRoutesHarness() {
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
