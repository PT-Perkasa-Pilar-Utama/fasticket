import { TICKET_ASSIGNEE_OPTIONS_MAX, type TicketAssigneeOption } from "@fasticket/shared";
import { and, asc, eq, isNull } from "drizzle-orm";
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

function buildActiveAgentInDivisionWhere(divisionId: string, userId?: string) {
  const conditions = [
    eq(users.divisionId, divisionId),
    eq(roles.name, "Agent"),
    eq(users.isActive, true),
    isNull(users.deletedAt),
    isNull(roles.deletedAt),
  ];
  if (userId !== undefined) {
    conditions.unshift(eq(users.id, userId));
  }
  return and(...conditions);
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
    .where(buildActiveAgentInDivisionWhere(divisionId, userId))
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

export async function listActiveAgentsInDivision(
  divisionId: string,
  executor: DbExecutor = db,
  limit: number = TICKET_ASSIGNEE_OPTIONS_MAX,
): Promise<TicketAssigneeOption[]> {
  const boundedLimit = Math.max(1, Math.min(Math.trunc(limit), TICKET_ASSIGNEE_OPTIONS_MAX));
  return executor
    .select({ id: users.id, name: users.name })
    .from(users)
    .innerJoin(roles, eq(users.roleId, roles.id))
    .where(buildActiveAgentInDivisionWhere(divisionId))
    .orderBy(asc(users.name), asc(users.id))
    .limit(boundedLimit);
}
