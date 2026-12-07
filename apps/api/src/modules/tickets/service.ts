import type { DbExecutor } from "../../shared/db/client";

/**
 * Ticket link checks used by Users and Organization delete guards.
 * Backed by the tickets table once BE-S1-08 introduces the ticket schema.
 */
export async function hasTicketsForUser(_userId: string, _executor?: DbExecutor): Promise<boolean> {
  return false;
}

export async function hasActiveTicketsForProject(
  _projectId: string,
  _executor?: DbExecutor,
): Promise<boolean> {
  return false;
}

export async function hasActiveTicketsForCategory(
  _categoryId: string,
  _executor?: DbExecutor,
): Promise<boolean> {
  return false;
}
