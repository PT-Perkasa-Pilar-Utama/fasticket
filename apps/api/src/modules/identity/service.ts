import type { DbExecutor } from "../../shared/db/client";
import { env } from "../../shared/env";
import {
  deleteSessionsByUserId,
  deleteSessionsByUserIds,
  findSessionByTokenHash,
  updateSessionActivity,
} from "./repository";

const MS_PER_MINUTE = 60_000;
const MS_PER_DAY = 86_400_000;

export function hashSessionToken(rawToken: string): string {
  const hasher = new Bun.CryptoHasher("sha256");
  hasher.update(rawToken);
  return hasher.digest("hex");
}

export async function revokeAllSessions(userId: string, executor?: DbExecutor): Promise<void> {
  await deleteSessionsByUserId(userId, executor);
}

export async function revokeSessionsForUsers(
  userIds: readonly string[],
  executor?: DbExecutor,
): Promise<void> {
  await deleteSessionsByUserIds(userIds, executor);
}

export async function resolveSessionUserId(
  rawToken: string,
  now: Date = new Date(),
): Promise<string | null> {
  const session = await findSessionByTokenHash(hashSessionToken(rawToken));
  if (!session || session.expiresAt <= now) {
    return null;
  }

  const ttlMs = env.SESSION_TTL_DAYS * MS_PER_DAY;
  const remainingMs = session.expiresAt.getTime() - now.getTime();
  const shouldExtend = remainingMs < ttlMs / 2;
  const shouldTouch = now.getTime() - session.lastActiveAt.getTime() >= MS_PER_MINUTE;

  if (shouldExtend || shouldTouch) {
    const nextExpiresAt = shouldExtend ? new Date(now.getTime() + ttlMs) : session.expiresAt;
    await updateSessionActivity(session.id, now, nextExpiresAt);
  }

  return session.userId;
}
