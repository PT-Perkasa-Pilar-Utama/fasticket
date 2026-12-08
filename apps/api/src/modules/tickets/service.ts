import { and, eq, isNull, ne, or } from "drizzle-orm";
import { type DbExecutor, db } from "../../shared/db/client";
import { tickets } from "../../shared/db/schema";

/**
 * Ticket link checks used by Users and Organization delete guards.
 * Queries the tickets table directly inside the tickets module boundary.
 */
export async function hasTicketsForUser(
  userId: string,
  executor: DbExecutor = db,
): Promise<boolean> {
  const rows = await executor
    .select({ id: tickets.id })
    .from(tickets)
    .where(or(eq(tickets.createdById, userId), eq(tickets.assigneeId, userId)))
    .limit(1);
  return rows.length > 0;
}

export async function hasActiveTicketsForProject(
  projectId: string,
  executor: DbExecutor = db,
): Promise<boolean> {
  const rows = await executor
    .select({ id: tickets.id })
    .from(tickets)
    .where(
      and(eq(tickets.projectId, projectId), isNull(tickets.deletedAt), ne(tickets.status, "Done")),
    )
    .limit(1);
  return rows.length > 0;
}

export async function hasActiveTicketsForCategory(
  categoryId: string,
  executor: DbExecutor = db,
): Promise<boolean> {
  const rows = await executor
    .select({ id: tickets.id })
    .from(tickets)
    .where(
      and(
        eq(tickets.categoryId, categoryId),
        isNull(tickets.deletedAt),
        ne(tickets.status, "Done"),
      ),
    )
    .limit(1);
  return rows.length > 0;
}
