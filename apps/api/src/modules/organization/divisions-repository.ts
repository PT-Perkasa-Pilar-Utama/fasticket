import { and, eq, isNull } from "drizzle-orm";
import { type DbExecutor, db } from "../../shared/db/client";
import { divisions } from "../../shared/db/schema";

export interface ActiveDivisionRef {
  id: string;
  name: string;
}

export async function selectActiveDivisionById(
  id: string,
  executor: DbExecutor = db,
): Promise<ActiveDivisionRef | null> {
  const rows = await executor
    .select({ id: divisions.id, name: divisions.name })
    .from(divisions)
    .where(and(eq(divisions.id, id), isNull(divisions.deletedAt)))
    .limit(1);

  return rows[0] ?? null;
}
