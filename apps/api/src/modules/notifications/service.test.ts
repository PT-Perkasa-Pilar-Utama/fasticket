import { describe, expect, it } from "bun:test";
import { Elysia } from "elysia";
import type { Actor } from "../../shared/auth";
import { buildErrorResponse } from "../../shared/error-handler";
import { createRequestId, SESSION_COOKIE_NAME } from "../../shared/http";
import type { NotificationRecord, NotificationsRepository } from "./repository";
import { createNotificationsRoutes } from "./routes";
import { createNotificationsService } from "./service";

const AGENT_ID = "00000000-0000-4000-8000-000000000101";
const OTHER_USER_ID = "00000000-0000-4000-8000-000000000102";
const TICKET_ID_1 = "00000000-0000-4000-8000-000000000201";
const TICKET_ID_2 = "00000000-0000-4000-8000-000000000202";
const NOTIF_ID_1 = "00000000-0000-4000-8000-000000000301";
const NOTIF_ID_2 = "00000000-0000-4000-8000-000000000302";
const NOTIF_ID_OTHER = "00000000-0000-4000-8000-000000000303";

const agentActor: Actor = {
  userId: AGENT_ID,
  roleId: "00000000-0000-4000-8000-000000000003",
  roleName: "Agent",
  divisionId: "00000000-0000-4000-8000-000000000010",
  permissions: new Set(["ticket.view"]),
};

function createTestHarness() {
  const rows: NotificationRecord[] = [
    {
      id: NOTIF_ID_1,
      userId: AGENT_ID,
      ticketId: TICKET_ID_1,
      type: "ticket_assigned",
      title: "Ticket TKT-20261208-0001 assigned to you",
      body: "You have been assigned to: Email setup",
      readAt: null,
      createdAt: new Date("2026-12-08T01:00:00.000Z"),
    },
    {
      id: NOTIF_ID_2,
      userId: AGENT_ID,
      ticketId: TICKET_ID_2,
      type: "ticket_created",
      title: "New ticket TKT-20261208-0002",
      body: "VPN issue",
      readAt: new Date("2026-12-08T01:30:00.000Z"),
      createdAt: new Date("2026-12-08T02:00:00.000Z"),
    },
    {
      id: NOTIF_ID_OTHER,
      userId: OTHER_USER_ID,
      ticketId: TICKET_ID_1,
      type: "ticket_created",
      title: "Other user's notification",
      body: null,
      readAt: null,
      createdAt: new Date("2026-12-08T03:00:00.000Z"),
    },
  ];

  const ticketCodes = new Map<string, string>([
    [TICKET_ID_1, "TKT-20261208-0001"],
    [TICKET_ID_2, "TKT-20261208-0002"],
  ]);

  const repo: NotificationsRepository = {
    async listByUser(input) {
      const filtered = rows
        .filter((row) => row.userId === input.userId && (!input.unreadOnly || row.readAt === null))
        .sort((a, b) => b.createdAt.getTime() - a.createdAt.getTime());
      const start = (input.page - 1) * input.pageSize;
      return {
        items: filtered.slice(start, start + input.pageSize),
        total: filtered.length,
      };
    },
    async countUnreadByUser(userId) {
      return rows.filter((row) => row.userId === userId && row.readAt === null).length;
    },
    async markAllReadByUser(userId, readAt) {
      let updated = 0;
      for (const row of rows) {
        if (row.userId === userId && row.readAt === null) {
          row.readAt = readAt;
          updated += 1;
        }
      }
      return updated;
    },
    async findByIdForUser(id, userId) {
      return rows.find((row) => row.id === id && row.userId === userId) ?? null;
    },
    async markOneReadIfUnread(id, userId, readAt) {
      const row = rows.find((item) => item.id === id && item.userId === userId && !item.readAt);
      if (!row) return null;
      row.readAt = readAt;
      return row;
    },
  };

  const service = createNotificationsService({
    repo,
    findTicketCodes: async (ids) => {
      const result = new Map<string, string>();
      for (const id of ids) {
        const code = ticketCodes.get(id);
        if (code) result.set(id, code);
      }
      return result;
    },
    now: () => new Date("2026-12-08T04:00:00.000Z"),
  });

  const app = new Elysia()
    .onError({ as: "global" }, ({ code, error, set }) => {
      const mapped = buildErrorResponse(code, error, createRequestId());
      set.status = mapped.status;
      return mapped.body;
    })
    .use(
      createNotificationsRoutes({
        service,
        resolveSession: async (token) => (token === "agent-token" ? agentActor : null),
      }),
    );

  return { app, rows };
}

describe("US-14 Notifications API", () => {
  it("lists own notifications newest first with ticketCode and filters unreadOnly (AC-14.01, AC-14.02)", async () => {
    const { app } = createTestHarness();

    const listRes = await app.handle(
      new Request("http://localhost/api/v1/notifications", {
        headers: { cookie: `${SESSION_COOKIE_NAME}=agent-token` },
      }),
    );
    expect(listRes.status).toBe(200);
    const listBody = (await listRes.json()) as {
      data: Array<{ id: string; ticketCode: string | null; readAt: string | null }>;
      meta: { total: number; pageSize: number };
    };
    expect(listBody.meta.total).toBe(2);
    expect(listBody.meta.pageSize).toBe(20);
    expect(listBody.data.map((item) => item.id)).toEqual([NOTIF_ID_2, NOTIF_ID_1]);
    expect(listBody.data[1]?.ticketCode).toBe("TKT-20261208-0001");

    const unreadRes = await app.handle(
      new Request("http://localhost/api/v1/notifications?unreadOnly=true", {
        headers: { cookie: `${SESSION_COOKIE_NAME}=agent-token` },
      }),
    );
    expect(unreadRes.status).toBe(200);
    const unreadBody = (await unreadRes.json()) as { data: Array<{ id: string }> };
    expect(unreadBody.data.map((item) => item.id)).toEqual([NOTIF_ID_1]);
  });

  it("returns unread badge count and marks all own notifications as read (AC-14.01)", async () => {
    const { app, rows } = createTestHarness();

    const countBefore = await app.handle(
      new Request("http://localhost/api/v1/notifications/unread-count", {
        headers: { cookie: `${SESSION_COOKIE_NAME}=agent-token` },
      }),
    );
    expect(countBefore.status).toBe(200);
    expect(await countBefore.json()).toEqual({ data: { count: 1 } });

    const readAllRes = await app.handle(
      new Request("http://localhost/api/v1/notifications/read-all", {
        method: "POST",
        headers: {
          cookie: `${SESSION_COOKIE_NAME}=agent-token`,
          origin: "http://localhost:5173",
        },
      }),
    );
    expect(readAllRes.status).toBe(200);
    expect(await readAllRes.json()).toEqual({ data: { updated: 1 } });

    const countAfter = await app.handle(
      new Request("http://localhost/api/v1/notifications/unread-count", {
        headers: { cookie: `${SESSION_COOKIE_NAME}=agent-token` },
      }),
    );
    expect(await countAfter.json()).toEqual({ data: { count: 0 } });
    expect(rows.find((row) => row.id === NOTIF_ID_OTHER)?.readAt).toBeNull();
  });

  it("marks one own notification as read idempotently and returns 404 for another user's notification (AC-14.01)", async () => {
    const { app } = createTestHarness();

    const first = await app.handle(
      new Request(`http://localhost/api/v1/notifications/${NOTIF_ID_1}/read`, {
        method: "POST",
        headers: {
          cookie: `${SESSION_COOKIE_NAME}=agent-token`,
          origin: "http://localhost:5173",
        },
      }),
    );
    expect(first.status).toBe(200);
    const firstBody = (await first.json()) as { data: { id: string; readAt: string | null } };
    expect(firstBody.data.id).toBe(NOTIF_ID_1);
    expect(firstBody.data.readAt).toBe("2026-12-08T04:00:00.000Z");

    const second = await app.handle(
      new Request(`http://localhost/api/v1/notifications/${NOTIF_ID_1}/read`, {
        method: "POST",
        headers: {
          cookie: `${SESSION_COOKIE_NAME}=agent-token`,
          origin: "http://localhost:5173",
        },
      }),
    );
    expect(second.status).toBe(200);
    const secondBody = (await second.json()) as { data: { readAt: string | null } };
    expect(secondBody.data.readAt).toBe("2026-12-08T04:00:00.000Z");

    const foreign = await app.handle(
      new Request(`http://localhost/api/v1/notifications/${NOTIF_ID_OTHER}/read`, {
        method: "POST",
        headers: {
          cookie: `${SESSION_COOKIE_NAME}=agent-token`,
          origin: "http://localhost:5173",
        },
      }),
    );
    expect(foreign.status).toBe(404);
    const foreignBody = (await foreign.json()) as { error: { code: string } };
    expect(foreignBody.error.code).toBe("NOT_FOUND");
  });

  it("rejects unauthenticated requests and unknown query params", async () => {
    const { app } = createTestHarness();

    const unauth = await app.handle(new Request("http://localhost/api/v1/notifications"));
    expect(unauth.status).toBe(401);
    expect(((await unauth.json()) as { error: { code: string } }).error.code).toBe(
      "UNAUTHENTICATED",
    );

    const badQuery = await app.handle(
      new Request("http://localhost/api/v1/notifications?foo=bar", {
        headers: { cookie: `${SESSION_COOKIE_NAME}=agent-token` },
      }),
    );
    expect(badQuery.status).toBe(422);
    expect(((await badQuery.json()) as { error: { code: string } }).error.code).toBe(
      "VALIDATION_ERROR",
    );

    for (const url of [
      "http://localhost/api/v1/notifications?page=1.5",
      "http://localhost/api/v1/notifications?pageSize=2.5",
    ]) {
      const fractional = await app.handle(
        new Request(url, {
          headers: { cookie: `${SESSION_COOKIE_NAME}=agent-token` },
        }),
      );
      expect(fractional.status).toBe(422);
      expect(((await fractional.json()) as { error: { code: string } }).error.code).toBe(
        "VALIDATION_ERROR",
      );
    }
  });
});
