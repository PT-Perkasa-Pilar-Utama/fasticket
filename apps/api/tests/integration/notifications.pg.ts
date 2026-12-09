import { afterAll, beforeAll, describe, expect, it } from "bun:test";
import { ERROR_CODES } from "@fasticket/shared";
import { inArray } from "drizzle-orm";
import { notificationsService, notifyUsers } from "../../src/modules/notifications/service";
import type { Actor } from "../../src/shared/auth";
import { db } from "../../src/shared/db/client";
import { divisions, notifications, roles, users } from "../../src/shared/db/schema";

const createdUserIds: string[] = [];
const createdRoleIds: string[] = [];
const createdDivisionIds: string[] = [];

let userA: Actor;
let userB: Actor;

async function insertUser(username: string, divisionId: string, roleId: string): Promise<Actor> {
  const [row] = await db
    .insert(users)
    .values({
      username,
      email: `${username}@fasticket.local`,
      name: username,
      passwordHash: "not-used-in-test",
      divisionId,
      roleId,
      isActive: true,
    })
    .returning({ id: users.id });
  if (!row) throw new Error("Failed to insert test user");
  createdUserIds.push(row.id);
  return {
    userId: row.id,
    roleId,
    roleName: "User",
    divisionId,
    permissions: new Set(["ticket.read"]),
  };
}

beforeAll(async () => {
  const tag = `${Date.now().toString(36)}_${Math.random().toString(36).slice(2, 6)}`;
  const [divRow] = await db
    .insert(divisions)
    .values({ name: `PgNotifDiv_${tag}` })
    .returning({ id: divisions.id });
  const [roleRow] = await db
    .insert(roles)
    .values({ name: `PgNotifRole_${tag}`, isSystem: false })
    .returning({ id: roles.id });
  if (!divRow || !roleRow) throw new Error("Failed to seed notification test refs");
  createdDivisionIds.push(divRow.id);
  createdRoleIds.push(roleRow.id);

  userA = await insertUser(`pgnt_a_${tag}`, divRow.id, roleRow.id);
  userB = await insertUser(`pgnt_b_${tag}`, divRow.id, roleRow.id);

  await notifyUsers([
    {
      userId: userA.userId,
      ticketId: null,
      type: "ticket_created",
      title: "Notif A1",
      body: "Body A1",
    },
    {
      userId: userA.userId,
      ticketId: null,
      type: "ticket_assigned",
      title: "Notif A2",
      body: "Body A2",
    },
    {
      userId: userB.userId,
      ticketId: null,
      type: "ticket_fixed",
      title: "Notif B1",
      body: "Body B1",
    },
  ]);
});

afterAll(async () => {
  if (createdUserIds.length > 0) {
    await db.delete(notifications).where(inArray(notifications.userId, createdUserIds));
    await db.delete(users).where(inArray(users.id, createdUserIds));
  }
  if (createdRoleIds.length > 0) {
    await db.delete(roles).where(inArray(roles.id, createdRoleIds));
  }
  if (createdDivisionIds.length > 0) {
    await db.delete(divisions).where(inArray(divisions.id, createdDivisionIds));
  }
});

describe("PostgreSQL integration: notifications isolation and read-state (BE-S1-14)", () => {
  it("lists only own notifications, tracks unread count, marks one and all read, and isolates other users (AC-14.01, AC-14.02)", async () => {
    const listA = await notificationsService.list(userA, { page: 1, pageSize: 20 });
    expect(listA.data).toHaveLength(2);
    expect(listA.meta.total).toBe(2);
    expect(await notificationsService.unreadCount(userA)).toEqual({ count: 2 });

    const firstId = listA.data[0]?.id ?? "";
    await expect(notificationsService.markRead(userB, firstId)).rejects.toMatchObject({
      code: ERROR_CODES.NOT_FOUND,
      status: 404,
    });

    const marked = await notificationsService.markRead(userA, firstId);
    expect(marked.readAt).not.toBeNull();
    expect(await notificationsService.unreadCount(userA)).toEqual({ count: 1 });

    const allRead = await notificationsService.markAllRead(userA);
    expect(allRead.updated).toBe(1);
    expect(await notificationsService.unreadCount(userA)).toEqual({ count: 0 });
    expect(await notificationsService.unreadCount(userB)).toEqual({ count: 1 });
  });
});
