import type {
  DashboardByStatusDto,
  DashboardDivisionCountDto,
  DashboardRecentTicketDto,
  DashboardSummaryDto,
  TicketStatus,
} from "@fasticket/shared";
import { and, desc, isNull, sql } from "drizzle-orm";
import type { Actor } from "../../shared/auth";
import { db } from "../../shared/db/client";
import { tickets } from "../../shared/db/schema";
import {
  findCategoriesByIds,
  findDivisionsByIds,
  findProjectsByIds,
} from "../organization/service";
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

  const [catMap, projMap] = await Promise.all([
    findCategoriesByIds(categoryIds),
    findProjectsByIds(projectIds),
  ]);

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
        divisionId: tickets.destinationDivisionId,
        count: sql<number>`count(*)::int`,
      })
      .from(tickets)
      .where(scopeWhere)
      .groupBy(tickets.destinationDivisionId),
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

  const divisionIds = divisionRows.map((row) => row.divisionId);
  const [divisionMap, recentTickets] = await Promise.all([
    findDivisionsByIds(divisionIds),
    hydrateRecentTickets(recentRows),
  ]);

  const byDivision: DashboardDivisionCountDto[] = divisionRows
    .map((row) => ({
      division: divisionMap.get(row.divisionId) ?? { id: row.divisionId, name: "Unknown" },
      count: row.count,
    }))
    .sort((a, b) => b.count - a.count || a.division.name.localeCompare(b.division.name));

  return {
    total,
    byStatus,
    byDivision,
    recentTickets,
  };
}
