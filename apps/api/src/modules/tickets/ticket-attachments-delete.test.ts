import { describe, expect, it } from "bun:test";
import { ERROR_CODES, type TicketDto } from "@fasticket/shared";
import { Elysia } from "elysia";
import type { Actor } from "../../shared/auth";
import type { DbExecutor } from "../../shared/db/client";
import { buildErrorResponse } from "../../shared/error-handler";
import { createRequestId } from "../../shared/http";
import type { RecordAuditInput } from "../audit/service";
import { createTicketAttachmentRoutes } from "./attachment-routes";
import {
  createTicketAttachmentService,
  type TicketAttachmentRepository,
} from "./attachment-service";
import { createMemoryAttachmentStore } from "./attachment-store";
import { createTicketDeleteRoutes } from "./delete-routes";
import { createTicketDeleteService, type TicketDeleteRepository } from "./delete-service";
import type { AttachmentInsertRow } from "./repository";

const TICKET_ID = "77777777-7777-4777-8777-000000000001";
const DIV_INFRA_ID = "44444444-4444-4444-8444-444444444441";
const DIV_HR_ID = "44444444-4444-4444-8444-444444444442";
const USER_HR_ID = "22222222-2222-4222-8222-222222222223";
const HEAD_INFRA_ID = "22222222-2222-4222-8222-222222222221";
const ADMIN_ID = "11111111-1111-4111-8111-111111111111";

const PNG_BYTES = new Uint8Array([0x89, 0x50, 0x4e, 0x47, 0x0d, 0x0a, 0x1a, 0x0a]);

function pngOfSize(size: number): Uint8Array {
  const bytes = new Uint8Array(size);
  bytes.set(PNG_BYTES);
  return bytes;
}

function ticket(): TicketDto {
  return {
    id: TICKET_ID,
    code: "TKT-20261214-0001",
    title: "Tiket lampiran",
    description: "Menguji lampiran setelah tiket dibuat",
    status: "Open",
    priority: "Medium",
    category: { id: "33333333-3333-4333-8333-333333333331", name: "Access Request" },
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
    createdAt: "2026-12-14T03:00:00.000Z",
    updatedAt: "2026-12-14T03:00:00.000Z",
  };
}

interface HarnessState {
  audits: RecordAuditInput[];
  deleted: boolean;
  existingBytes: number;
  failInsert: boolean;
}

function createHarness() {
  const state: HarnessState = {
    audits: [],
    deleted: false,
    existingBytes: 0,
    failInsert: false,
  };
  const attachmentStore = createMemoryAttachmentStore();
  let attachmentSequence = 0;

  const repository: TicketAttachmentRepository & TicketDeleteRepository = {
    async runInTransaction(fn) {
      return fn({} as DbExecutor);
    },
    async findTicketDtoById() {
      return state.deleted ? null : ticket();
    },
    async lockTicketForUpdate() {
      return !state.deleted;
    },
    async sumAttachmentBytes() {
      return state.existingBytes;
    },
    async insertAttachmentsReturning(rows) {
      if (state.failInsert) throw new Error("Simulated insert failure");
      return rows.map((row: AttachmentInsertRow) => {
        attachmentSequence += 1;
        return {
          id: `88888888-8888-4888-8888-${String(attachmentSequence).padStart(12, "0")}`,
          ticketId: row.ticketId,
          originalName: row.originalName,
          mimeType: row.mimeType,
          sizeBytes: row.sizeBytes,
          createdAt: "2026-12-14T04:00:00.000Z",
        };
      });
    },
    async softDeleteTicket() {
      if (state.deleted) return false;
      state.deleted = true;
      return true;
    },
  };

  const attachmentService = createTicketAttachmentService({
    repository,
    attachmentStore,
    recordAudit: async (input) => {
      state.audits.push(input);
    },
  });
  const deleteService = createTicketDeleteService({
    repository,
    recordAudit: async (input) => {
      state.audits.push(input);
    },
    now: () => new Date("2026-12-14T05:00:00.000Z"),
  });

  const actors = new Map<string, Actor>([
    [
      "admin",
      {
        userId: ADMIN_ID,
        roleId: "r-admin",
        roleName: "Admin",
        divisionId: DIV_HR_ID,
        permissions: new Set(["ticket.read", "ticket.update", "ticket.delete"]),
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
      "outsider",
      {
        userId: "22222222-2222-4222-8222-222222222229",
        roleId: "r-user",
        roleName: "User",
        divisionId: DIV_HR_ID,
        permissions: new Set(["ticket.read", "ticket.update"]),
      },
    ],
    [
      "reader",
      {
        userId: USER_HR_ID,
        roleId: "r-reader",
        roleName: "User",
        divisionId: DIV_HR_ID,
        permissions: new Set(["ticket.read"]),
      },
    ],
    [
      "head-deleter",
      {
        userId: "22222222-2222-4222-8222-222222222228",
        roleId: "r-head-deleter",
        roleName: "Head of Division",
        divisionId: DIV_INFRA_ID,
        permissions: new Set(["ticket.read", "ticket.delete"]),
      },
    ],
  ]);

  const app = new Elysia()
    .onError({ as: "global" }, ({ code, error, set }) => {
      const mapped = buildErrorResponse(code, error, createRequestId());
      set.status = mapped.status;
      return mapped.body;
    })
    .use(
      createTicketAttachmentRoutes(attachmentService, async (token) => actors.get(token) ?? null),
    )
    .use(createTicketDeleteRoutes(deleteService, async (token) => actors.get(token) ?? null));

  return { app, state, attachmentStore };
}

function uploadRequest(token: string, fileName: string, bytes: Uint8Array): Request {
  const form = new FormData();
  form.append("attachments", new File([bytes], fileName, { type: "image/png" }));
  return new Request(`http://localhost/api/v1/tickets/${TICKET_ID}/attachments`, {
    method: "POST",
    headers: { cookie: `ft_session=${token}`, origin: "http://localhost:5173" },
    body: form,
  });
}

function deleteRequest(token: string): Request {
  return new Request(`http://localhost/api/v1/tickets/${TICKET_ID}`, {
    method: "DELETE",
    headers: { cookie: `ft_session=${token}`, origin: "http://localhost:5173" },
  });
}

describe("US-08 post-create attachment upload (AC-08.05, AC-08.08, AC-08.09)", () => {
  it("stores a PNG and returns the attachment DTO with audit (AC-08.05)", async () => {
    const { app, state, attachmentStore } = createHarness();
    const res = await app.handle(uploadRequest("head-infra", "screenshot.png", PNG_BYTES));
    expect(res.status).toBe(201);
    const body = (await res.json()) as {
      data: Array<{ originalName: string; mimeType: string; sizeBytes: number; createdAt: string }>;
    };
    expect(body.data).toHaveLength(1);
    expect(body.data[0]?.originalName).toBe("screenshot.png");
    expect(body.data[0]?.mimeType).toBe("image/png");
    expect(body.data[0]?.createdAt).toBe("2026-12-14T04:00:00.000Z");
    expect(attachmentStore.files.size).toBe(1);
    expect(state.audits.map((item) => item.action)).toEqual(["ticket.attachment_added"]);
  });

  it("rejects a non-image file with ATTACHMENT_TYPE (AC-08.08)", async () => {
    const { app, state, attachmentStore } = createHarness();
    const res = await app.handle(
      uploadRequest("head-infra", "issue.docx", new TextEncoder().encode("not an image")),
    );
    expect(res.status).toBe(422);
    const body = (await res.json()) as { error: { code: string } };
    expect(body.error.code).toBe(ERROR_CODES.ATTACHMENT_TYPE);
    expect(attachmentStore.files.size).toBe(0);
    expect(state.audits).toHaveLength(0);
  });

  it("rejects uploads that exceed 10 MB together with existing attachments (AC-08.09)", async () => {
    const { app, state, attachmentStore } = createHarness();
    state.existingBytes = 9 * 1024 * 1024;
    const res = await app.handle(
      uploadRequest("head-infra", "large.png", pngOfSize(2 * 1024 * 1024)),
    );
    expect(res.status).toBe(422);
    const body = (await res.json()) as { error: { code: string } };
    expect(body.error.code).toBe(ERROR_CODES.ATTACHMENT_TOO_LARGE);
    expect(attachmentStore.files.size).toBe(0);
  });

  it("returns 404 for a ticket outside the actor row scope", async () => {
    const { app } = createHarness();
    const res = await app.handle(uploadRequest("outsider", "screenshot.png", PNG_BYTES));
    expect(res.status).toBe(404);
  });

  it("returns 403 without ticket.update", async () => {
    const { app } = createHarness();
    const res = await app.handle(uploadRequest("reader", "screenshot.png", PNG_BYTES));
    expect(res.status).toBe(403);
  });

  it("removes stored files when the metadata insert fails", async () => {
    const { app, state, attachmentStore } = createHarness();
    state.failInsert = true;
    const res = await app.handle(uploadRequest("head-infra", "screenshot.png", PNG_BYTES));
    expect(res.status).toBe(500);
    expect(attachmentStore.files.size).toBe(0);
  });
});

describe("Q-27 ticket archive delete", () => {
  it("soft deletes the ticket and records ticket.deleted for Admin", async () => {
    const { app, state } = createHarness();
    const res = await app.handle(deleteRequest("admin"));
    expect(res.status).toBe(204);
    expect(state.deleted).toBe(true);
    expect(state.audits.map((item) => item.action)).toEqual(["ticket.deleted"]);
  });

  it("returns 403 for a non-Admin even with ticket.delete", async () => {
    const { app, state } = createHarness();
    const res = await app.handle(deleteRequest("head-deleter"));
    expect(res.status).toBe(403);
    expect(state.deleted).toBe(false);
  });

  it("returns 404 for a missing or already archived ticket", async () => {
    const { app, state } = createHarness();
    state.deleted = true;
    const res = await app.handle(deleteRequest("admin"));
    expect(res.status).toBe(404);
  });
});
