import type {
  ListTicketsQuery,
  TicketDto,
  TicketPriority,
  TicketSortField,
  TicketStatus,
} from "@fasticket/shared";
import { and, asc, desc, eq, ilike, isNull, or, type SQL, sql } from "drizzle-orm";
import type { Actor } from "../../shared/auth";
import { tickets } from "../../shared/db/schema";

export interface TicketScopeTarget {
  createdById: string;
  assigneeId: string | null;
  destinationDivisionId: string;
}

export const TICKET_PRIORITY_RANK: Record<TicketPriority, number> = {
  Low: 1,
  Medium: 2,
  High: 3,
  Urgent: 4,
};

export const TICKET_STATUS_RANK: Record<TicketStatus, number> = {
  Open: 1,
  Acknowledged: 2,
  "In Progress": 3,
  Pending: 4,
  Fixed: 5,
  Done: 6,
};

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

const PRIORITY_RANK_SQL = sql`CASE ${tickets.priority}
  WHEN 'Low' THEN 1
  WHEN 'Medium' THEN 2
  WHEN 'High' THEN 3
  WHEN 'Urgent' THEN 4
  ELSE 0
END`;

const STATUS_RANK_SQL = sql`CASE ${tickets.status}
  WHEN 'Open' THEN 1
  WHEN 'Acknowledged' THEN 2
  WHEN 'In Progress' THEN 3
  WHEN 'Pending' THEN 4
  WHEN 'Fixed' THEN 5
  WHEN 'Done' THEN 6
  ELSE 0
END`;

export function buildTicketOrderBy(sort: TicketSortField, order: "asc" | "desc"): SQL {
  const direction = order === "asc" ? asc : desc;
  if (sort === "updatedAt") return direction(tickets.updatedAt);
  if (sort === "priority") return direction(PRIORITY_RANK_SQL);
  if (sort === "status") return direction(STATUS_RANK_SQL);
  return direction(tickets.createdAt);
}

function matchesTextSearch(ticket: TicketDto, q: string | undefined): boolean {
  if (!q) return true;
  const needle = q.toLowerCase();
  const haystack = `${ticket.title}\n${ticket.description}\n${ticket.code}`.toLowerCase();
  return haystack.includes(needle);
}

export function matchesTicketFilters(
  ticket: TicketDto,
  filters: Pick<ListTicketsQuery, "q" | "status" | "categoryId" | "divisionId" | "priority">,
): boolean {
  if (filters.status && ticket.status !== filters.status) return false;
  if (filters.categoryId && ticket.category.id !== filters.categoryId) return false;
  if (filters.divisionId && ticket.destinationDivision.id !== filters.divisionId) return false;
  if (filters.priority && ticket.priority !== filters.priority) return false;
  return matchesTextSearch(ticket, filters.q);
}

export function compareTickets(
  left: TicketDto,
  right: TicketDto,
  sort: TicketSortField,
  order: "asc" | "desc",
): number {
  const factor = order === "asc" ? 1 : -1;
  if (sort === "priority") {
    return (TICKET_PRIORITY_RANK[left.priority] - TICKET_PRIORITY_RANK[right.priority]) * factor;
  }
  if (sort === "status") {
    return (TICKET_STATUS_RANK[left.status] - TICKET_STATUS_RANK[right.status]) * factor;
  }
  if (sort === "updatedAt") {
    return left.updatedAt.localeCompare(right.updatedAt) * factor;
  }
  return left.createdAt.localeCompare(right.createdAt) * factor;
}
