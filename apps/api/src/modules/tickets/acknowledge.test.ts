import { describe, expect, it } from "bun:test";
import { ERROR_CODES, type TicketDto } from "@fasticket/shared";
import { Elysia } from "elysia";
import type { Actor } from "../../shared/auth";
import { buildErrorResponse } from "../../shared/error-handler";
import { createRequestId } from "../../shared/http";
import type { RecordAuditInput } from "../audit/service";
import { createMemoryAttachmentStore } from "./attachment-store";
import { createTicketDetailRoutes } from "./detail-routes";
import { createTicketDetailService, type TicketDetailRepository } from "./detail-service";

const TICKET_ID = "77777777-7777-4777-8777-000000000001";
const TICKET_ATTACHMENT_ID = "88888888-8888-4888-8888-000000000011";
const USER_HR_ID = "22222222-2222-4222-8222-222222222223";
const HEAD_INFRA_ID = "22222222-2222-4222-8222-222222222221";
const DIV_INFRA_ID = "44444444-4444-4444-8444-444444444441";
const DIV_HR_ID = "44444444-4444-4444-8444-444444444442";
const ALLOWED_ORIGIN = "http://localhost:5173";

function createAckHarness(options?: { forceConflict?: boolean }) {
  const ticketStore = new Map<string, TicketDto>([
    [
      TICKET_ID,
      {
        id: TICKET_ID,
        code: "TKT-20260205-0001",
        title: "Pembuatan Email PPU",
        description: "Pembuatan email baru",
        status: "Open",
        priority: "Medium",
        category: { id: "33333333-3333-4333-8333-333333333331", name: "New Email Creation" },
        project: null,
        destinationDivision: { id: DIV_INFRA_ID, name: "Infrastructure" },
        createdBy: { id: USER_HR_ID, name: "User HR", username: "user.hr" },
        assignee: null,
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
      if (options?.forceConflict) return false;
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
    async findAttachmentById() {
      return null;
    },
    async findAttachmentsByTicketId(ticketId) {
      if (ticketId !== TICKET_ID) return [];
      return [
        {
          id: TICKET_ATTACHMENT_ID,
          originalName: "lampiran-awal.png",
          mimeType: "image/png",
          sizeBytes: 512,
        },
      ];
    },
  };

  const service = createTicketDetailService({
    repository,
    attachmentStore: createMemoryAttachmentStore(),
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
      "head-infra",
      {
        userId: HEAD_INFRA_ID,
        roleId: "r-head",
        roleName: "Head of Division",
        divisionId: DIV_INFRA_ID,
        permissions: new Set(["ticket.read", "ticket.update"]),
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

  return { testApp, auditEvents, emitted };
}

describe("US-11 Ticket Acknowledge API", () => {
  it("acknowledges Open -> Acknowledged for destination Head and stays idempotent (AC-11.04)", async () => {
    const { testApp, auditEvents, emitted } = createAckHarness();
    const res = await testApp.handle(
      new Request(`http://localhost/api/v1/tickets/${TICKET_ID}/acknowledge`, {
        method: "POST",
        headers: { origin: ALLOWED_ORIGIN, cookie: "ft_session=head-infra" },
      }),
    );
    expect(res.status).toBe(200);
    const body = (await res.json()) as { data: TicketDto };
    const expectedAttachments = [
      {
        id: TICKET_ATTACHMENT_ID,
        originalName: "lampiran-awal.png",
        mimeType: "image/png",
        sizeBytes: 512,
      },
    ];
    expect(body.data.status).toBe("Acknowledged");
    expect(body.data.acknowledgedAt).toBe("2026-02-05T04:00:00.000Z");
    expect(body.data.attachments).toEqual(expectedAttachments);
    expect(auditEvents).toHaveLength(1);
    expect(emitted).toHaveLength(1);

    const repeat = await testApp.handle(
      new Request(`http://localhost/api/v1/tickets/${TICKET_ID}/acknowledge`, {
        method: "POST",
        headers: { origin: ALLOWED_ORIGIN, cookie: "ft_session=head-infra" },
      }),
    );
    expect(repeat.status).toBe(200);
    const repeatBody = (await repeat.json()) as { data: TicketDto };
    expect(repeatBody.data.status).toBe("Acknowledged");
    expect(repeatBody.data.attachments).toEqual(expectedAttachments);
    expect(auditEvents).toHaveLength(1);
    expect(emitted).toHaveLength(1);
  });

  it("forbids non-Head User from acknowledging a ticket with 403 FORBIDDEN (AC-11.04)", async () => {
    const { testApp } = createAckHarness();
    const res = await testApp.handle(
      new Request(`http://localhost/api/v1/tickets/${TICKET_ID}/acknowledge`, {
        method: "POST",
        headers: { origin: ALLOWED_ORIGIN, cookie: "ft_session=user-hr" },
      }),
    );
    expect(res.status).toBe(403);
    const body = (await res.json()) as { error: { code: string } };
    expect(body.error.code).toBe(ERROR_CODES.FORBIDDEN);
  });

  it("returns 409 CONFLICT when conditional update detects a concurrent status change (AC-11.04)", async () => {
    const { testApp } = createAckHarness({ forceConflict: true });
    const res = await testApp.handle(
      new Request(`http://localhost/api/v1/tickets/${TICKET_ID}/acknowledge`, {
        method: "POST",
        headers: { origin: ALLOWED_ORIGIN, cookie: "ft_session=head-infra" },
      }),
    );
    expect(res.status).toBe(409);
    const body = (await res.json()) as { error: { code: string } };
    expect(body.error.code).toBe(ERROR_CODES.CONFLICT);
  });
});
