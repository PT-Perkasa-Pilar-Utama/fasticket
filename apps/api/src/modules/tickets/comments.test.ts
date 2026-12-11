import { describe, expect, it } from "bun:test";
import { ERROR_CODES, type TicketCommentDto } from "@fasticket/shared";
import { Elysia } from "elysia";
import type { Actor } from "../../shared/auth";
import type { DbExecutor } from "../../shared/db/client";
import { buildErrorResponse } from "../../shared/error-handler";
import { createRequestId, SESSION_COOKIE_NAME } from "../../shared/http";
import type { RecordAuditInput } from "../audit/service";
import { createTicketCommentsRoutes } from "./comments-routes";
import {
  createTicketCommentsService,
  type TicketCommentRecord,
  type TicketCommentsRepository,
} from "./comments-service";

const TICKET_ID = "77777777-7777-4777-8777-000000000001";
const HEAD_ID = "22222222-2222-4222-8222-222222222221";
const USER_HR_ID = "22222222-2222-4222-8222-222222222222";
const OTHER_USER_ID = "22222222-2222-4222-8222-222222222223";
const DIV_INFRA_ID = "33333333-3333-4333-8333-333333333331";
const DIV_HR_ID = "33333333-3333-4333-8333-333333333332";
const ORIGIN = "http://localhost:5173";

const ACTORS: Record<string, Actor> = {
  head: {
    userId: HEAD_ID,
    roleId: "44444444-4444-4444-8444-444444444442",
    roleName: "Head of Division",
    divisionId: DIV_INFRA_ID,
    permissions: new Set(["ticket.read", "ticket.update"]),
  },
  hr: {
    userId: USER_HR_ID,
    roleId: "44444444-4444-4444-8444-444444444444",
    roleName: "User",
    divisionId: DIV_HR_ID,
    permissions: new Set(["ticket.read", "ticket.update"]),
  },
  other: {
    userId: OTHER_USER_ID,
    roleId: "44444444-4444-4444-8444-444444444444",
    roleName: "User",
    divisionId: DIV_HR_ID,
    permissions: new Set(["ticket.read", "ticket.update"]),
  },
};

function createCommentsHarness() {
  const comments: TicketCommentRecord[] = [];
  const audits: RecordAuditInput[] = [];
  let seq = 1;

  const scope = {
    createdById: USER_HR_ID,
    assigneeId: null,
    destinationDivisionId: DIV_INFRA_ID,
  };

  const repository: TicketCommentsRepository = {
    async runInTransaction(fn) {
      return fn({} as DbExecutor);
    },
    async findTicketScope(id) {
      return id === TICKET_ID ? scope : null;
    },
    async lockActiveTicketForShare(id) {
      return id === TICKET_ID ? scope : null;
    },
    async listComments(ticketId, input) {
      const filtered = comments
        .filter((c) => c.ticketId === ticketId)
        .sort((a, b) =>
          input.order === "desc"
            ? b.createdAt.getTime() - a.createdAt.getTime()
            : a.createdAt.getTime() - b.createdAt.getTime(),
        );
      const start = (input.page - 1) * input.pageSize;
      return { items: filtered.slice(start, start + input.pageSize), total: filtered.length };
    },
    async insertComment(input) {
      const row: TicketCommentRecord = {
        id: `99999999-9999-4999-8999-${String(seq++).padStart(12, "0")}`,
        ticketId: input.ticketId,
        authorId: input.authorId,
        body: input.body,
        createdAt: new Date(Date.UTC(2026, 11, 9, 1, seq, 0)),
      };
      comments.push(row);
      return row;
    },
  };

  const service = createTicketCommentsService({
    repository,
    findUsersSummaryByIds: async () =>
      new Map([
        [HEAD_ID, { id: HEAD_ID, name: "Head Infra", username: "head.infra" }],
        [USER_HR_ID, { id: USER_HR_ID, name: "HR User", username: "user.hr" }],
      ]),
    recordAudit: async (entry) => {
      audits.push(entry);
    },
    emitCommentAdded: async () => {},
  });

  const app = new Elysia()
    .onError({ as: "global" }, ({ code, error, set }) => {
      const mapped = buildErrorResponse(code, error, createRequestId());
      set.status = mapped.status;
      return mapped.body;
    })
    .use(createTicketCommentsRoutes(service, async (token) => ACTORS[token] ?? null));

  return { app, audits };
}

describe("US-20 Ticket Comments API", () => {
  it("allows Head of Division and creator to post and list comments oldest first (AC-20.01, AC-20.02)", async () => {
    const { app, audits } = createCommentsHarness();

    const first = await app.handle(
      new Request(`http://localhost/api/v1/tickets/${TICKET_ID}/comments`, {
        method: "POST",
        headers: {
          cookie: `${SESSION_COOKIE_NAME}=head`,
          origin: ORIGIN,
          "content-type": "application/json",
        },
        body: JSON.stringify({ body: "Susi Susanto : susi@ppu.co.id" }),
      }),
    );
    expect(first.status).toBe(201);

    const reply = await app.handle(
      new Request(`http://localhost/api/v1/tickets/${TICKET_ID}/comments`, {
        method: "POST",
        headers: {
          cookie: `${SESSION_COOKIE_NAME}=hr`,
          origin: ORIGIN,
          "content-type": "application/json",
        },
        body: JSON.stringify({ body: "Terima kasih, email sudah diterima" }),
      }),
    );
    expect(reply.status).toBe(201);

    const listRes = await app.handle(
      new Request(`http://localhost/api/v1/tickets/${TICKET_ID}/comments`, {
        headers: { cookie: `${SESSION_COOKIE_NAME}=hr` },
      }),
    );
    expect(listRes.status).toBe(200);
    const listBody = (await listRes.json()) as { data: TicketCommentDto[] };
    expect(listBody.data.map((item) => item.author.username)).toEqual(["head.infra", "user.hr"]);
    expect(audits.filter((a) => a.action === "ticket.comment_added")).toHaveLength(2);
  });

  it("hides out-of-scope ticket with 404 and rejects blank comments with 422", async () => {
    const { app } = createCommentsHarness();

    const hidden = await app.handle(
      new Request(`http://localhost/api/v1/tickets/${TICKET_ID}/comments`, {
        headers: { cookie: `${SESSION_COOKIE_NAME}=other` },
      }),
    );
    expect(hidden.status).toBe(404);
    expect(((await hidden.json()) as { error: { code: string } }).error.code).toBe(
      ERROR_CODES.NOT_FOUND,
    );

    const blank = await app.handle(
      new Request(`http://localhost/api/v1/tickets/${TICKET_ID}/comments`, {
        method: "POST",
        headers: {
          cookie: `${SESSION_COOKIE_NAME}=hr`,
          origin: ORIGIN,
          "content-type": "application/json",
        },
        body: JSON.stringify({ body: "   " }),
      }),
    );
    expect(blank.status).toBe(422);

    const fractionalPage = await app.handle(
      new Request(`http://localhost/api/v1/tickets/${TICKET_ID}/comments?page=1.5`, {
        headers: { cookie: `${SESSION_COOKIE_NAME}=hr` },
      }),
    );
    expect(fractionalPage.status).toBe(422);
    expect(((await fractionalPage.json()) as { error: { code: string } }).error.code).toBe(
      ERROR_CODES.VALIDATION_ERROR,
    );

    const fractionalSize = await app.handle(
      new Request(`http://localhost/api/v1/tickets/${TICKET_ID}/comments?pageSize=2.5`, {
        headers: { cookie: `${SESSION_COOKIE_NAME}=hr` },
      }),
    );
    expect(fractionalSize.status).toBe(422);
    expect(((await fractionalSize.json()) as { error: { code: string } }).error.code).toBe(
      ERROR_CODES.VALIDATION_ERROR,
    );

    const extraField = await app.handle(
      new Request(`http://localhost/api/v1/tickets/${TICKET_ID}/comments`, {
        method: "POST",
        headers: {
          cookie: `${SESSION_COOKIE_NAME}=hr`,
          origin: ORIGIN,
          "content-type": "application/json",
        },
        body: JSON.stringify({ body: "Halo", ticketId: TICKET_ID }),
      }),
    );
    expect(extraField.status).toBe(422);
    expect(((await extraField.json()) as { error: { code: string } }).error.code).toBe(
      ERROR_CODES.VALIDATION_ERROR,
    );
  });
});
