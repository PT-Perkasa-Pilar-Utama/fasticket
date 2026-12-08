import type {
  DashboardByStatusDto,
  DashboardDivisionCountDto,
  DashboardRecentTicketDto,
  DashboardSummaryDto,
  TicketStatus,
} from "@fasticket/shared";
import { and, desc, eq, inArray, isNull, sql } from "drizzle-orm";
import type { Actor } from "../../shared/auth";
import { db } from "../../shared/db/client";
import { categories, divisions, projects, tickets } from "../../shared/db/schema";
import { buildTicketScopeSql } from "./query";

const RECENT_TICKETS_LIMIT = 10;

export function createEmptyStatusCounts(): DashboardByStatusDto {
  return {
    Open: 0,
    Acknowledged: 0,
    "In Progress": 0,
    Pending: 0,
    Fixed: 0,
    Done: 0,
  };
}

function isKnownStatus(status: string, counts: DashboardByStatusDto): status is TicketStatus {
  return Object.hasOwn(counts, status);
}

async function hydrateRecentTickets(
  rows: ReadonlyArray<{
    id: string;
    ticketCode: string;
    title: string;
    description: string;
    status: string;
    categoryId: string;
    projectId: string | null;
    createdAt: Date;
  }>,
): Promise<DashboardRecentTicketDto[]> {
  if (rows.length === 0) return [];

  const categoryIds = [...new Set(rows.map((row) => row.categoryId))];
  const projectIds = [
    ...new Set(rows.map((row) => row.projectId).filter((id): id is string => id !== null)),
  ];

  const [categoryRows, projectRows] = await Promise.all([
    db
      .select({ id: categories.id, name: categories.name })
      .from(categories)
      .where(inArray(categories.id, categoryIds)),
    projectIds.length > 0
      ? db
          .select({ id: projects.id, name: projects.name })
          .from(projects)
          .where(inArray(projects.id, projectIds))
      : Promise.resolve([]),
  ]);

  const catMap = new Map(categoryRows.map((row) => [row.id, row]));
  const projMap = new Map(projectRows.map((row) => [row.id, row]));

  return rows.map((row) => {
    const category = catMap.get(row.categoryId) ?? { id: row.categoryId, name: "Unknown" };
    const project = row.projectId ? (projMap.get(row.projectId) ?? null) : null;
    return {
      id: row.id,
      code: row.ticketCode,
      title: row.title,
      description: row.description,
      status: row.status as TicketStatus,
      category,
      project,
      createdAt: row.createdAt.toISOString(),
    };
  });
}

export async function getScopedDashboardSummary(actor: Actor): Promise<DashboardSummaryDto> {
  const scopeWhere = and(isNull(tickets.deletedAt), buildTicketScopeSql(actor));

  const [statusRows, divisionRows, recentRows] = await Promise.all([
    db
      .select({
        status: tickets.status,
        count: sql<number>`count(*)::int`,
      })
      .from(tickets)
      .where(scopeWhere)
      .groupBy(tickets.status),
    db
      .select({
        divisionId: divisions.id,
        divisionName: divisions.name,
        count: sql<number>`count(*)::int`,
      })
      .from(tickets)
      .innerJoin(divisions, eq(tickets.destinationDivisionId, divisions.id))
      .where(scopeWhere)
      .groupBy(divisions.id, divisions.name)
      .orderBy(desc(sql<number>`count(*)::int`), divisions.name),
    db
      .select({
        id: tickets.id,
        ticketCode: tickets.ticketCode,
        title: tickets.title,
        description: tickets.description,
        status: tickets.status,
        categoryId: tickets.categoryId,
        projectId: tickets.projectId,
        createdAt: tickets.createdAt,
      })
      .from(tickets)
      .where(scopeWhere)
      .orderBy(desc(tickets.createdAt), desc(tickets.id))
      .limit(RECENT_TICKETS_LIMIT),
  ]);

  const byStatus = createEmptyStatusCounts();
  let total = 0;
  for (const row of statusRows) {
    if (isKnownStatus(row.status, byStatus)) {
      byStatus[row.status] = row.count;
    }
    total += row.count;
  }

  const byDivision: DashboardDivisionCountDto[] = divisionRows.map((row) => ({
    division: { id: row.divisionId, name: row.divisionName },
    count: row.count,
  }));

  const recentTickets = await hydrateRecentTickets(recentRows);

  return {
    total,
    byStatus,
    byDivision,
    recentTickets,
  };
}
