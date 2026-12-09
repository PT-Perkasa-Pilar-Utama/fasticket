import { describe, expect, it } from "bun:test";
import { ERROR_CODES, TICKET_CODE_REGEX, type TicketDto } from "@fasticket/shared";
import { Elysia } from "elysia";
import type { Actor } from "../../shared/auth";
import { buildErrorResponse } from "../../shared/error-handler";
import { createRequestId } from "../../shared/http";
import type { RecordAuditInput } from "../audit/service";
import type { NotificationInsertRow } from "../notifications/service";
import { createMemoryAttachmentStore } from "./attachment-store";
import { createTicketCreator } from "./create-service";
import type { AttachmentInsertRow, TicketInsertValues, TicketsRepository } from "./repository";
import { createTicketsRoutes } from "./routes";

const USER_ID = "22222222-2222-4222-8222-222222222222";
const HEAD_INFRA_ID = "99999999-9999-4999-8999-999999999999";
const CAT_EMAIL_ID = "33333333-3333-4333-8333-333333333331";
const CAT_PROJECT_ID = "33333333-3333-4333-8333-333333333332";
const DIV_INFRA_ID = "44444444-4444-4444-8444-444444444441";
const PROJ_JFAST_ID = "55555555-5555-4555-8555-555555555551";
const ALLOWED_ORIGIN = "http://localhost:5173";

function makePngBytes(size = 64): Uint8Array {
  const bytes = new Uint8Array(size);
  bytes.set([0x89, 0x50, 0x4e, 0x47, 0x0d, 0x0a, 0x1a, 0x0a], 0);
  return bytes;
}

function makeJpegBytes(size = 64): Uint8Array {
  const bytes = new Uint8Array(size);
  bytes.set([0xff, 0xd8, 0xff, 0xe0], 0);
  return bytes;
}

function createTicketHarness() {
  const categoriesMap = new Map([
    [CAT_EMAIL_ID, { id: CAT_EMAIL_ID, name: "New Email Creation" }],
    [CAT_PROJECT_ID, { id: CAT_PROJECT_ID, name: "Project Issue" }],
  ]);
  const divisionsMap = new Map([[DIV_INFRA_ID, { id: DIV_INFRA_ID, name: "Infrastructure" }]]);
  const projectsMap = new Map([[PROJ_JFAST_ID, { id: PROJ_JFAST_ID, name: "New JFAST" }]]);

  const dailyCounters = new Map<string, number>();
  const ticketsStore = new Map<string, TicketDto>();
  const attachmentsStore: AttachmentInsertRow[] = [];
  const notificationsStore: NotificationInsertRow[] = [];
  const auditEvents: RecordAuditInput[] = [];
  const emittedTickets: TicketDto[] = [];
  const attachmentStore = createMemoryAttachmentStore();
  let idSeq = 1;

  const repository: TicketsRepository = {
    async runInTransaction(fn) {
      return fn({} as never);
    },
    async nextDailyTicketNumber(isoDay) {
      const next = (dailyCounters.get(isoDay) ?? 0) + 1;
      dailyCounters.set(isoDay, next);
      return next;
    },
    async insertTicket(values: TicketInsertValues) {
      const id = values.id ?? `77777777-7777-4777-8777-${String(idSeq++).padStart(12, "0")}`;
      const now = "2026-02-05T03:00:00.000Z";
      ticketsStore.set(id, {
        id,
        code: values.ticketCode,
        title: values.title,
        description: values.description,
        status: values.status,
        priority: values.priority,
        category: categoriesMap.get(values.categoryId) ?? { id: values.categoryId, name: "" },
        project: values.projectId
          ? (projectsMap.get(values.projectId) ?? { id: values.projectId, name: "" })
          : null,
        destinationDivision: divisionsMap.get(values.destinationDivisionId) ?? {
          id: values.destinationDivisionId,
          name: "",
        },
        createdBy: { id: values.createdById, name: "User HR", username: "user.hr" },
        assignee: null,
        pending: null,
        attachmentCount: 0,
        commentCount: 0,
        acknowledgedAt: null,
        fixedAt: null,
        doneAt: null,
        createdAt: now,
        updatedAt: now,
      });
      return id;
    },
    async insertAttachments(rows) {
      attachmentsStore.push(...rows);
      for (const row of rows) {
        const ticket = ticketsStore.get(row.ticketId);
        if (ticket) ticket.attachmentCount += 1;
      }
    },
    async listReferencedAttachmentKeys(keys) {
      const set = new Set(attachmentsStore.map((row) => row.storageKey));
      return new Set(keys.filter((k) => set.has(k)));
    },
    async findTicketDtoById(id) {
      return ticketsStore.get(id) ?? null;
    },
    async hasTicketsForUser() {
      return false;
    },
    async hasActiveTicketsForProject() {
      return false;
    },
    async hasActiveTicketsForCategory() {
      return false;
    },
  };

  const creator = createTicketCreator({
    repository,
    findActiveCategoryById: async (id) => categoriesMap.get(id) ?? null,
    findActiveDivisionById: async (id) => divisionsMap.get(id) ?? null,
    findActiveProjectById: async (id) => projectsMap.get(id) ?? null,
    findDivisionHeadUserIds: async () => [HEAD_INFRA_ID],
    notifyUsers: async (rows) => {
      notificationsStore.push(...rows);
    },
    recordAudit: async (event) => {
      auditEvents.push(event);
    },
    attachmentStore,
    emitTicketCreated: async (ticket) => {
      emittedTickets.push(ticket);
    },
    now: () => new Date("2026-02-05T03:00:00.000Z"),
  });

  const userActor: Actor = {
    userId: USER_ID,
    roleId: "11111111-1111-4111-8111-111111111111",
    roleName: "User",
    divisionId: "44444444-4444-4444-8444-444444444442",
    permissions: new Set(["ticket.create", "ticket.read"]),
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
      createTicketsRoutes(creator, async (token) => (token === "user-token" ? userActor : null)),
    );

  return { testApp, notificationsStore, auditEvents, attachmentStore, emittedTickets };
}

function authHeaders(): Record<string, string> {
  return {
    cookie: "ft_session=user-token",
    origin: ALLOWED_ORIGIN,
  };
}

describe("US-08 Ticket Creation API", () => {
  it("creates a ticket without optional project/attachments, notifies head, and audits (AC-08.01, AC-08.02, AC-08.03, AC-08.06)", async () => {
    const { testApp, notificationsStore, auditEvents, emittedTickets } = createTicketHarness();
    const form = new FormData();
    form.set("title", "Pembuatan Email PPU untuk Karyawan Baru");
    form.set(
      "description",
      "Pembuatan email baru untuk karyawan baru bernama Susi Susanto dan Siti Susanti",
    );
    form.set("categoryId", CAT_EMAIL_ID);
    form.set("destinationDivisionId", DIV_INFRA_ID);

    const res = await testApp.handle(
      new Request("http://localhost/api/v1/tickets", {
        method: "POST",
        headers: authHeaders(),
        body: form,
      }),
    );

    expect(res.status).toBe(201);
    const body = (await res.json()) as { data: TicketDto };
    expect(body.data.code).toBe("TKT-20260205-0001");
    expect(TICKET_CODE_REGEX.test(body.data.code)).toBe(true);
    expect(body.data.status).toBe("Open");
    expect(body.data.priority).toBe("Medium");
    expect(body.data.project).toBeNull();
    expect(body.data.attachmentCount).toBe(0);
    expect(notificationsStore[0]?.userId).toBe(HEAD_INFRA_ID);
    expect(auditEvents[0]?.action).toBe("ticket.created");
    expect(emittedTickets).toHaveLength(1);
  });

  it("creates a ticket with project and multiple JPG/PNG attachments under 10 MB (AC-08.04, AC-08.05)", async () => {
    const { testApp, attachmentStore } = createTicketHarness();
    const form = new FormData();
    form.set("title", "Issue Deployment Sistem X");
    form.set("description", "Muncul error XXX ketika mengakses sistem");
    form.set("categoryId", CAT_PROJECT_ID);
    form.set("destinationDivisionId", DIV_INFRA_ID);
    form.set("projectId", PROJ_JFAST_ID);
    form.append(
      "attachments",
      new File([makePngBytes(2048)], "Error Aplikasi X.png", { type: "image/png" }),
    );
    form.append(
      "attachments",
      new File([makeJpegBytes(3072)], "Issue Aplikasi.jpg", { type: "image/jpeg" }),
    );

    const res = await testApp.handle(
      new Request("http://localhost/api/v1/tickets", {
        method: "POST",
        headers: authHeaders(),
        body: form,
      }),
    );

    expect(res.status).toBe(201);
    const body = (await res.json()) as { data: TicketDto };
    expect(body.data.project?.name).toBe("New JFAST");
    expect(body.data.attachmentCount).toBe(2);
    expect(attachmentStore.files.size).toBe(2);
  });

  it("generates unique sequential ticket codes under concurrent creates (AC-08.06)", async () => {
    const { testApp } = createTicketHarness();
    const requests = Array.from({ length: 5 }, (_, idx) => {
      const form = new FormData();
      form.set("title", `Concurrent Issue ${idx + 1}`);
      form.set("description", "Testing concurrent ticket code generation");
      form.set("categoryId", CAT_EMAIL_ID);
      form.set("destinationDivisionId", DIV_INFRA_ID);
      return testApp.handle(
        new Request("http://localhost/api/v1/tickets", {
          method: "POST",
          headers: authHeaders(),
          body: form,
        }),
      );
    });

    const responses = await Promise.all(requests);
    const codes: string[] = [];
    for (const res of responses) {
      expect(res.status).toBe(201);
      const body = (await res.json()) as { data: TicketDto };
      codes.push(body.data.code);
    }
    codes.sort();
    expect(codes).toEqual([
      "TKT-20260205-0001",
      "TKT-20260205-0002",
      "TKT-20260205-0003",
      "TKT-20260205-0004",
      "TKT-20260205-0005",
    ]);
  });

  it("returns VALIDATION_ERROR when Destination Division is missing (AC-08.07)", async () => {
    const { testApp } = createTicketHarness();
    const form = new FormData();
    form.set("title", "Issue X");
    form.set("description", "ABC123");
    form.set("categoryId", CAT_PROJECT_ID);

    const res = await testApp.handle(
      new Request("http://localhost/api/v1/tickets", {
        method: "POST",
        headers: authHeaders(),
        body: form,
      }),
    );

    expect(res.status).toBe(422);
    const body = (await res.json()) as {
      error: { code: string; fields?: Array<{ field: string; message: string }> };
    };
    expect(body.error.code).toBe(ERROR_CODES.VALIDATION_ERROR);
    expect(body.error.fields?.some((f) => f.message === "Destination Division is Required")).toBe(
      true,
    );
  });

  it("rejects non-JPG/PNG attachment by content sniffing with ATTACHMENT_TYPE (AC-08.08)", async () => {
    const { testApp } = createTicketHarness();
    const form = new FormData();
    form.set("title", "Issue Docx");
    form.set("description", "Invalid file format");
    form.set("categoryId", CAT_PROJECT_ID);
    form.set("destinationDivisionId", DIV_INFRA_ID);
    form.append(
      "attachments",
      new File([new Uint8Array([0x50, 0x4b, 0x03, 0x04])], "Issue Aplikasi.docx", {
        type: "application/vnd.openxmlformats-officedocument.wordprocessingml.document",
      }),
    );

    const res = await testApp.handle(
      new Request("http://localhost/api/v1/tickets", {
        method: "POST",
        headers: authHeaders(),
        body: form,
      }),
    );

    expect(res.status).toBe(422);
    const body = (await res.json()) as { error: { code: string; message: string } };
    expect(body.error.code).toBe(ERROR_CODES.ATTACHMENT_TYPE);
    expect(body.error.message).toBe("Please Upload File in JPG, JPEG, PNG with Size Maximum 10 Mb");
  });

  it("rejects attachments exceeding 10 MB total with ATTACHMENT_TOO_LARGE (AC-08.09)", async () => {
    const { testApp } = createTicketHarness();
    const form = new FormData();
    form.set("title", "Issue Large File");
    form.set("description", "File over 10 MB");
    form.set("categoryId", CAT_PROJECT_ID);
    form.set("destinationDivisionId", DIV_INFRA_ID);
    form.append(
      "attachments",
      new File([makeJpegBytes(11 * 1024 * 1024)], "Issue Aplikasi.jpg", { type: "image/jpeg" }),
    );

    const res = await testApp.handle(
      new Request("http://localhost/api/v1/tickets", {
        method: "POST",
        headers: authHeaders(),
        body: form,
      }),
    );

    expect(res.status).toBe(422);
    const body = (await res.json()) as { error: { code: string; message: string } };
    expect(body.error.code).toBe(ERROR_CODES.ATTACHMENT_TOO_LARGE);
    expect(body.error.message).toBe("Please Upload File in JPG, JPEG, PNG with Size Maximum 10 Mb");
  });
});
