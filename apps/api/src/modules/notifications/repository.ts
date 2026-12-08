import { and, desc, eq, isNull, sql } from "drizzle-orm";
import { type DbExecutor, db } from "../../shared/db/client";
import { notifications } from "../../shared/db/schema";

export interface NotificationInsertRow {
  userId: string;
  ticketId: string | null;
  type: string;
  title: string;
  body: string | null;
}

export interface NotificationRecord {
  id: string;
  userId: string;
  ticketId: string | null;
  type: string;
  title: string;
  body: string | null;
  readAt: Date | null;
  createdAt: Date;
}

export interface ListNotificationsRepoInput {
  userId: string;
  unreadOnly: boolean;
  page: number;
  pageSize: number;
}

export interface ListNotificationsRepoResult {
  items: NotificationRecord[];
  total: number;
}

export interface NotificationsRepository {
  listByUser(input: ListNotificationsRepoInput): Promise<ListNotificationsRepoResult>;
  countUnreadByUser(userId: string): Promise<number>;
  markAllReadByUser(userId: string, readAt: Date): Promise<number>;
  findByIdForUser(id: string, userId: string): Promise<NotificationRecord | null>;
  markOneReadIfUnread(id: string, userId: string, readAt: Date): Promise<NotificationRecord | null>;
}

export async function insertNotifications(
  rows: readonly NotificationInsertRow[],
  executor: DbExecutor = db,
): Promise<void> {
  if (rows.length === 0) return;
  await executor.insert(notifications).values([...rows]);
}

function buildUserScopeWhere(userId: string, unreadOnly: boolean) {
  return unreadOnly
    ? and(eq(notifications.userId, userId), isNull(notifications.readAt))
    : eq(notifications.userId, userId);
}

export const notificationsRepository: NotificationsRepository = {
  async listByUser(input): Promise<ListNotificationsRepoResult> {
    const whereClause = buildUserScopeWhere(input.userId, input.unreadOnly);
    const offset = (input.page - 1) * input.pageSize;

    const [items, countRows] = await Promise.all([
      db
        .select()
        .from(notifications)
        .where(whereClause)
        .orderBy(desc(notifications.createdAt), desc(notifications.id))
        .limit(input.pageSize)
        .offset(offset),
      db.select({ count: sql<number>`count(*)::int` }).from(notifications).where(whereClause),
    ]);

    return { items, total: countRows[0]?.count ?? 0 };
  },

  async countUnreadByUser(userId): Promise<number> {
    const rows = await db
      .select({ count: sql<number>`count(*)::int` })
      .from(notifications)
      .where(and(eq(notifications.userId, userId), isNull(notifications.readAt)));
    return rows[0]?.count ?? 0;
  },

  async markAllReadByUser(userId, readAt): Promise<number> {
    const updated = await db
      .update(notifications)
      .set({ readAt })
      .where(and(eq(notifications.userId, userId), isNull(notifications.readAt)))
      .returning({ id: notifications.id });
    return updated.length;
  },

  async findByIdForUser(id, userId): Promise<NotificationRecord | null> {
    const rows = await db
      .select()
      .from(notifications)
      .where(and(eq(notifications.id, id), eq(notifications.userId, userId)))
      .limit(1);
    return rows[0] ?? null;
  },

  async markOneReadIfUnread(id, userId, readAt): Promise<NotificationRecord | null> {
    const rows = await db
      .update(notifications)
      .set({ readAt })
      .where(
        and(
          eq(notifications.id, id),
          eq(notifications.userId, userId),
          isNull(notifications.readAt),
        ),
      )
      .returning();
    return rows[0] ?? null;
  },
};
