import { and, eq, inArray, isNull } from "drizzle-orm";
import { type DbExecutor, db } from "../../shared/db/client";
import { roles, users } from "../../shared/db/schema";

export async function findDivisionHeadUserIds(
  divisionId: string,
  executor: DbExecutor = db,
): Promise<string[]> {
  const rows = await executor
    .select({ id: users.id })
    .from(users)
    .innerJoin(roles, eq(users.roleId, roles.id))
    .where(
      and(
        eq(users.divisionId, divisionId),
        eq(roles.name, "Head of Division"),
        eq(users.isActive, true),
        isNull(users.deletedAt),
        isNull(roles.deletedAt),
      ),
    );
  return rows.map((row) => row.id);
}

export interface ActiveAgentRef {
  id: string;
  name: string;
  username: string;
}

export async function findActiveAgentInDivision(
  userId: string,
  divisionId: string,
  executor: DbExecutor = db,
): Promise<ActiveAgentRef | null> {
  const rows = await executor
    .select({ id: users.id, name: users.name, username: users.username })
    .from(users)
    .innerJoin(roles, eq(users.roleId, roles.id))
    .where(
      and(
        eq(users.id, userId),
        eq(users.divisionId, divisionId),
        eq(roles.name, "Agent"),
        eq(users.isActive, true),
        isNull(users.deletedAt),
        isNull(roles.deletedAt),
      ),
    )
    .for("share", { of: users })
    .limit(1);
  return rows[0] ?? null;
}

export async function findUserDivisionIdById(
  userId: string,
  executor: DbExecutor = db,
): Promise<string | null> {
  const rows = await executor
    .select({ divisionId: users.divisionId })
    .from(users)
    .where(eq(users.id, userId))
    .limit(1);
  return rows[0]?.divisionId ?? null;
}

export async function findUsersSummaryByIds(
  userIds: readonly string[],
  executor: DbExecutor = db,
): Promise<ReadonlyMap<string, ActiveAgentRef>> {
  const uniqueIds = [...new Set(userIds)];
  if (uniqueIds.length === 0) return new Map();
  const rows = await executor
    .select({ id: users.id, name: users.name, username: users.username })
    .from(users)
    .where(inArray(users.id, uniqueIds));
  return new Map(rows.map((row) => [row.id, row]));
}
