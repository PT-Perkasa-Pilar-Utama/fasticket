import type { ListTicketsQuery, TicketSortField } from "@fasticket/shared";
import { and, asc, desc, eq, ilike, isNull, or, type SQL, sql } from "drizzle-orm";
import type { Actor } from "../../shared/auth";
import { tickets } from "../../shared/db/schema";

export interface TicketScopeTarget {
  createdById: string;
  assigneeId: string | null;
  destinationDivisionId: string;
}

export function buildTicketScopeSql(actor: Actor): SQL {
  if (actor.roleName === "Admin") {
    return sql`true`;
  }
  if (actor.roleName === "Head of Division") {
    return (
      or(
        eq(tickets.destinationDivisionId, actor.divisionId),
        eq(tickets.createdById, actor.userId),
      ) ?? eq(tickets.createdById, actor.userId)
    );
  }
  if (actor.roleName === "Agent") {
    return (
      or(eq(tickets.assigneeId, actor.userId), eq(tickets.createdById, actor.userId)) ??
      eq(tickets.createdById, actor.userId)
    );
  }
  return eq(tickets.createdById, actor.userId);
}

export function isTicketVisibleToActor(actor: Actor, ticket: TicketScopeTarget): boolean {
  if (actor.roleName === "Admin") return true;
  if (actor.roleName === "Head of Division") {
    return ticket.destinationDivisionId === actor.divisionId || ticket.createdById === actor.userId;
  }
  if (actor.roleName === "Agent") {
    return ticket.assigneeId === actor.userId || ticket.createdById === actor.userId;
  }
  return ticket.createdById === actor.userId;
}

export function buildTicketListWhere(
  actor: Actor,
  filters: Pick<ListTicketsQuery, "q" | "status" | "categoryId" | "divisionId" | "priority">,
): SQL {
  const conditions: SQL[] = [isNull(tickets.deletedAt), buildTicketScopeSql(actor)];

  const trimmedQuery = filters.q?.trim();
  if (trimmedQuery && trimmedQuery.length > 0) {
    const pattern = `%${trimmedQuery}%`;
    const textMatch = or(
      ilike(tickets.title, pattern),
      ilike(tickets.description, pattern),
      ilike(tickets.ticketCode, pattern),
    );
    if (textMatch) conditions.push(textMatch);
  }

  if (filters.status) conditions.push(eq(tickets.status, filters.status));
  if (filters.categoryId) conditions.push(eq(tickets.categoryId, filters.categoryId));
  if (filters.divisionId) conditions.push(eq(tickets.destinationDivisionId, filters.divisionId));
  if (filters.priority) conditions.push(eq(tickets.priority, filters.priority));

  return and(...conditions) ?? isNull(tickets.deletedAt);
}

export function buildTicketOrderBy(sort: TicketSortField, order: "asc" | "desc"): SQL {
  const direction = order === "asc" ? asc : desc;
  if (sort === "updatedAt") return direction(tickets.updatedAt);
  if (sort === "priority") return direction(tickets.priority);
  if (sort === "status") return direction(tickets.status);
  return direction(tickets.createdAt);
}
