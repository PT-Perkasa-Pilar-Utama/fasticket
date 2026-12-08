import { eq, inArray } from "drizzle-orm";
import { type DbExecutor, db } from "../../shared/db/client";
import { sessions } from "../../shared/db/schema";

export interface SessionRecord {
  id: string;
  userId: string;
  expiresAt: Date;
  lastActiveAt: Date;
}

export async function findSessionByTokenHash(
  tokenHash: string,
  executor: DbExecutor = db,
): Promise<SessionRecord | null> {
  const rows = await executor
    .select({
      id: sessions.id,
      userId: sessions.userId,
      expiresAt: sessions.expiresAt,
      lastActiveAt: sessions.lastActiveAt,
    })
    .from(sessions)
    .where(eq(sessions.tokenHash, tokenHash))
    .limit(1);

  return rows[0] ?? null;
}

export async function updateSessionActivity(
  sessionId: string,
  lastActiveAt: Date,
  expiresAt: Date,
  executor: DbExecutor = db,
): Promise<void> {
  await executor
    .update(sessions)
    .set({ lastActiveAt, expiresAt })
    .where(eq(sessions.id, sessionId));
}

export async function deleteSessionsByUserId(
  userId: string,
  executor: DbExecutor = db,
): Promise<void> {
  await executor.delete(sessions).where(eq(sessions.userId, userId));
}

export interface SessionInsertInput {
  tokenHash: string;
  userId: string;
  expiresAt: Date;
  ipAddress: string | null;
  userAgent: string | null;
}

export async function insertSession(
  input: SessionInsertInput,
  executor: DbExecutor = db,
): Promise<void> {
  await executor.insert(sessions).values(input);
}

export async function deleteSessionByTokenHash(
  tokenHash: string,
  executor: DbExecutor = db,
): Promise<void> {
  await executor.delete(sessions).where(eq(sessions.tokenHash, tokenHash));
}

export async function deleteSessionsByUserIds(
  userIds: readonly string[],
  executor: DbExecutor = db,
): Promise<void> {
  if (userIds.length === 0) return;
  await executor.delete(sessions).where(inArray(sessions.userId, [...userIds]));
}
