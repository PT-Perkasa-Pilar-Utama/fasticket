import { and, eq, gt, isNull } from "drizzle-orm";
import { type DbExecutor, db } from "../../shared/db/client";
import { passwordResetTokens } from "../../shared/db/schema";

export interface PasswordResetTokenInsertInput {
  tokenHash: string;
  userId: string;
  expiresAt: Date;
}

export interface ConsumedResetToken {
  id: string;
  userId: string;
}

export async function insertPasswordResetToken(
  input: PasswordResetTokenInsertInput,
  executor: DbExecutor = db,
): Promise<void> {
  await executor.insert(passwordResetTokens).values(input);
}

/**
 * Atomically marks a valid, unused, non-expired token as used and returns its owner.
 * Because PostgreSQL locks the matched row and re-evaluates the WHERE clause after
 * any concurrent commit, at most one concurrent caller can ever consume the same token.
 */
export async function consumeValidPasswordResetToken(
  tokenHash: string,
  now: Date,
  executor: DbExecutor = db,
): Promise<ConsumedResetToken | null> {
  const rows = await executor
    .update(passwordResetTokens)
    .set({ usedAt: now })
    .where(
      and(
        eq(passwordResetTokens.tokenHash, tokenHash),
        isNull(passwordResetTokens.usedAt),
        gt(passwordResetTokens.expiresAt, now),
      ),
    )
    .returning({ id: passwordResetTokens.id, userId: passwordResetTokens.userId });

  return rows[0] ?? null;
}
