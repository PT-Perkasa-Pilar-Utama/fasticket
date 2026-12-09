import { describe, expect, it } from "bun:test";
import { ERROR_CODES, type TicketDto } from "@fasticket/shared";
import { Elysia } from "elysia";
import type { Actor } from "../../shared/auth";
import { buildErrorResponse } from "../../shared/error-handler";
import { createRequestId, SESSION_COOKIE_NAME } from "../../shared/http";
import type { RecordAuditInput } from "../audit/service";
import {
  cleanupOrphanAttachmentFiles,
  startOrphanAttachmentCleanupSchedule,
} from "./attachment-cleanup";
import {
  type AttachmentStore,
  allocateAttachmentStorageKey,
  createMemoryAttachmentStore,
} from "./attachment-store";
import { createTicketCreator } from "./create-service";
import type { TicketInsertValues, TicketsRepository } from "./repository";
import { createTicketsRoutes } from "./routes";

const ALLOWED_ORIGIN = "http://localhost:5173";
const CAT_ID = "11111111-1111-4111-8111-111111111101";
const DIV_ID = "22222222-2222-4222-8222-222222222201";
const PNG_BYTES = new Uint8Array([0x89, 0x50, 0x4e, 0x47, 0x0d, 0x0a, 0x1a, 0x0a, 0x00, 0x00]);

const USER_ACTOR: Actor = {
  userId: "99999999-9999-4999-8999-999999999902",
  roleId: "88888888-8888-4888-8888-888888888802",
  roleName: "User",
  divisionId: DIV_ID,
  permissions: new Set(["ticket.create"]),
};

function buildGuardHarness(options: {
  actor: Actor;
  failOnPutCall?: number;
  failTransaction?: boolean;
}) {
  let inTransaction = false;
  let txCallCount = 0;
  const putInsideTxFlags: boolean[] = [];
  const ticketsStore = new Map<string, TicketDto>();
  const auditEvents: RecordAuditInput[] = [];
  const baseStore = createMemoryAttachmentStore();
  let putCalls = 0;

  const attachmentStore: AttachmentStore = {
    async put(ticketId, attachment, preallocatedKey) {
      putCalls += 1;
      putInsideTxFlags.push(inTransaction);
      if (options.failOnPutCall !== undefined && putCalls === options.failOnPutCall) {
        throw new Error("Simulated disk write failure");
      }
      return baseStore.put(
        ticketId,
        attachment,
        preallocatedKey ?? allocateAttachmentStorageKey(ticketId, attachment.ext),
      );
    },
    async get(storageKey) {
      return baseStore.get(storageKey);
    },
    async delete(storageKey) {
      await baseStore.delete(storageKey);
    },
  };

  const repository: TicketsRepository = {
    async runInTransaction(fn) {
      txCallCount += 1;
      inTransaction = true;
      try {
        if (options.failTransaction) {
          throw new Error("Simulated DB commit failure");
        }
        return await fn({} as never);
      } finally {
        inTransaction = false;
      }
    },
    async nextDailyTicketNumber() {
      return 1;
    },
    async insertTicket(values: TicketInsertValues) {
      const id = values.id ?? "77777777-7777-4777-8777-000000000001";
      ticketsStore.set(id, {
        id,
        code: values.ticketCode,
        title: values.title,
        description: values.description,
        status: values.status,
        priority: values.priority,
        category: { id: CAT_ID, name: "Email" },
        project: null,
        destinationDivision: { id: DIV_ID, name: "Infrastructure" },
        createdBy: { id: values.createdById, name: "User", username: "user" },
        assignee: null,
        pending: null,
        attachmentCount: 0,
        commentCount: 0,
        acknowledgedAt: null,
        fixedAt: null,
        doneAt: null,
        createdAt: "2026-02-05T03:00:00.000Z",
        updatedAt: "2026-02-05T03:00:00.000Z",
      });
      return id;
    },
    async insertAttachments(rows) {
      for (const row of rows) {
        const ticket = ticketsStore.get(row.ticketId);
        if (ticket) ticket.attachmentCount += 1;
      }
    },
    async listReferencedAttachmentKeys() {
      return new Set<string>();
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
    findActiveCategoryById: async () => ({ id: CAT_ID, name: "Email" }),
    findActiveDivisionById: async () => ({ id: DIV_ID, name: "Infrastructure" }),
    findActiveProjectById: async () => null,
    findDivisionHeadUserIds: async () => [],
    notifyUsers: async () => {},
    recordAudit: async (event) => {
      auditEvents.push(event);
    },
    attachmentStore,
    emitTicketCreated: async () => {},
    now: () => new Date("2026-02-05T03:00:00.000Z"),
  });

  const app = new Elysia()
    .onError({ as: "global" }, ({ code, error, set }) => {
      const mapped = buildErrorResponse(code, error, createRequestId());
      set.status = mapped.status;
      return mapped.body;
    })
    .use(createTicketsRoutes(creator, async () => options.actor));

  return {
    app,
    ticketsStore,
    auditEvents,
    putInsideTxFlags,
    getTxCallCount: () => txCallCount,
    storedFiles: baseStore.files,
  };
}

function buildForm(files: File[] = []): FormData {
  const form = new FormData();
  form.set("title", "Pembuatan Email Baru");
  form.set("description", "Mohon dibuatkan akun email");
  form.set("categoryId", CAT_ID);
  form.set("destinationDivisionId", DIV_ID);
  for (const file of files) {
    form.append("attachments", file);
  }
  return form;
}

describe("POST /api/v1/tickets guards, storage isolation, and orphan cleanup (BE-S1-08)", () => {
  it("rejects Admin with 403 FORBIDDEN even when granted ticket.create and creates no ticket (AC-08.01)", async () => {
    const adminActor: Actor = {
      userId: "99999999-9999-4999-8999-999999999901",
      roleId: "88888888-8888-4888-8888-888888888801",
      roleName: "Admin",
      divisionId: DIV_ID,
      permissions: new Set(["ticket.create"]),
    };
    const harness = buildGuardHarness({ actor: adminActor });

    const res = await harness.app.handle(
      new Request("http://localhost/api/v1/tickets", {
        method: "POST",
        headers: { origin: ALLOWED_ORIGIN, cookie: `${SESSION_COOKIE_NAME}=admin-sess` },
        body: buildForm(),
      }),
    );

    expect(res.status).toBe(403);
    const body = (await res.json()) as { error: { code: string } };
    expect(body.error.code).toBe(ERROR_CODES.FORBIDDEN);
    expect(harness.ticketsStore.size).toBe(0);
    expect(harness.auditEvents).toHaveLength(0);
  });

  it("writes attachment files outside the DB transaction before commit (AC-08.05)", async () => {
    const harness = buildGuardHarness({ actor: USER_ACTOR });

    const res = await harness.app.handle(
      new Request("http://localhost/api/v1/tickets", {
        method: "POST",
        headers: { origin: ALLOWED_ORIGIN, cookie: `${SESSION_COOKIE_NAME}=user-sess` },
        body: buildForm([new File([PNG_BYTES], "screen.png", { type: "image/png" })]),
      }),
    );

    expect(res.status).toBe(201);
    expect(harness.putInsideTxFlags).toEqual([false]);
    expect(harness.storedFiles.size).toBe(1);
    expect(harness.auditEvents).toHaveLength(1);
  });

  it("cleans up written files without opening a DB transaction or writing audit rows when storage fails (AC-08.05)", async () => {
    const harness = buildGuardHarness({ actor: USER_ACTOR, failOnPutCall: 2 });

    const res = await harness.app.handle(
      new Request("http://localhost/api/v1/tickets", {
        method: "POST",
        headers: { origin: ALLOWED_ORIGIN, cookie: `${SESSION_COOKIE_NAME}=user-sess` },
        body: buildForm([
          new File([PNG_BYTES], "first.png", { type: "image/png" }),
          new File([PNG_BYTES], "second.png", { type: "image/png" }),
        ]),
      }),
    );

    expect(res.status).toBe(500);
    expect(harness.putInsideTxFlags).toEqual([false, false]);
    expect(harness.getTxCallCount()).toBe(0);
    expect(harness.storedFiles.size).toBe(0);
    expect(harness.ticketsStore.size).toBe(0);
    expect(harness.auditEvents).toHaveLength(0);
  });

  it("deletes pre-written files when the DB transaction fails without leaving committed rows (AC-08.05)", async () => {
    const harness = buildGuardHarness({ actor: USER_ACTOR, failTransaction: true });

    const res = await harness.app.handle(
      new Request("http://localhost/api/v1/tickets", {
        method: "POST",
        headers: { origin: ALLOWED_ORIGIN, cookie: `${SESSION_COOKIE_NAME}=user-sess` },
        body: buildForm([new File([PNG_BYTES], "screen.png", { type: "image/png" })]),
      }),
    );

    expect(res.status).toBe(500);
    expect(harness.getTxCallCount()).toBe(1);
    expect(harness.storedFiles.size).toBe(0);
    expect(harness.ticketsStore.size).toBe(0);
    expect(harness.auditEvents).toHaveLength(0);
  });

  it("deletes only old unreferenced orphan files in cleanupOrphanAttachmentFiles (AC-08.05)", async () => {
    const nowMs = Date.parse("2026-12-09T12:00:00.000Z");
    const deleted: string[] = [];

    const result = await cleanupOrphanAttachmentFiles(60 * 60 * 1000, {
      listStoredFiles: async () => [
        { storageKey: "t1/orphan-old.png", mtimeMs: nowMs - 2 * 60 * 60 * 1000 },
        { storageKey: "t1/referenced-old.png", mtimeMs: nowMs - 2 * 60 * 60 * 1000 },
        { storageKey: "t2/inflight-new.png", mtimeMs: nowMs - 5 * 60 * 1000 },
      ],
      listReferencedAttachmentKeys: async () => new Set(["t1/referenced-old.png"]),
      deleteStoredFile: async (key) => {
        deleted.push(key);
      },
      nowMs: () => nowMs,
    });

    expect(result.scannedCount).toBe(3);
    expect(result.deletedKeys).toEqual(["t1/orphan-old.png"]);
    expect(deleted).toEqual(["t1/orphan-old.png"]);
  });

  it("invokes orphan attachment cleanup on schedule, logs failures safely, and stops cleanly (AC-08.05)", async () => {
    const observedMinAges: number[] = [];
    const loggedErrors: unknown[] = [];

    const handle = startOrphanAttachmentCleanupSchedule({
      intervalMs: 15,
      minAgeMs: 30_000,
      runCleanup: async (minAgeMs) => {
        observedMinAges.push(minAgeMs);
        if (observedMinAges.length === 1) {
          throw new Error("Transient DB error");
        }
        return { scannedCount: 1, deletedKeys: [] };
      },
      onError: (error) => {
        loggedErrors.push(error);
      },
    });

    await new Promise((resolve) => setTimeout(resolve, 65));
    handle.stop();
    const countAtStop = observedMinAges.length;
    await new Promise((resolve) => setTimeout(resolve, 40));

    expect(countAtStop).toBeGreaterThanOrEqual(2);
    expect(observedMinAges.every((age) => age === 30_000)).toBe(true);
    expect(loggedErrors).toHaveLength(1);
    expect(observedMinAges.length).toBe(countAtStop);
  });
});
