import { and, eq, isNull } from "drizzle-orm";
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
