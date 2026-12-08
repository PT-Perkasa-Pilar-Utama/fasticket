import type { TicketStatus, TicketStatusMonitorDto } from "@fasticket/shared";
import { and, eq, inArray, isNull } from "drizzle-orm";
import type { Actor } from "../../shared/auth";
import { type DbExecutor, db } from "../../shared/db/client";
import { categories, divisions, tickets, users } from "../../shared/db/schema";
import { notFoundError } from "../../shared/errors";
import { isTicketVisibleToActor, type TicketScopeTarget } from "./query";

export interface TicketMonitorRecord extends TicketScopeTarget {
  code: string;
  title: string;
  status: TicketStatus;
  category: { id: string; name: string };
  fromDivision: { id: string; name: string };
  toDivision: { id: string; name: string };
  lastUpdatedAt: Date;
}

export interface TicketMonitorRepository {
  findByCode(normalizedCode: string, executor?: DbExecutor): Promise<TicketMonitorRecord | null>;
}

export interface TicketMonitorService {
  getStatusByCode(actor: Actor, rawCode: string): Promise<TicketStatusMonitorDto>;
}

const NOT_FOUND_OR_NO_ACCESS_MSG = "Tiket tidak ditemukan atau Anda tidak memiliki akses";

export const drizzleTicketMonitorRepository: TicketMonitorRepository = {
  async findByCode(normalizedCode, executor = db) {
    const rows = await executor
      .select({
        ticketCode: tickets.ticketCode,
        title: tickets.title,
        status: tickets.status,
        categoryId: tickets.categoryId,
        destinationDivisionId: tickets.destinationDivisionId,
        createdById: tickets.createdById,
        assigneeId: tickets.assigneeId,
        updatedAt: tickets.updatedAt,
      })
      .from(tickets)
      .where(and(eq(tickets.ticketCode, normalizedCode), isNull(tickets.deletedAt)))
      .limit(1);

    const row = rows[0];
    if (!row) return null;

    const [catRows, creatorRows] = await Promise.all([
      executor
        .select({ id: categories.id, name: categories.name })
        .from(categories)
        .where(eq(categories.id, row.categoryId))
        .limit(1),
      executor
        .select({ divisionId: users.divisionId })
        .from(users)
        .where(eq(users.id, row.createdById))
        .limit(1),
    ]);

    const fromDivisionId = creatorRows[0]?.divisionId ?? row.destinationDivisionId;
    const divisionIds = [...new Set([fromDivisionId, row.destinationDivisionId])];
    const divRows = await executor
      .select({ id: divisions.id, name: divisions.name })
      .from(divisions)
      .where(inArray(divisions.id, divisionIds));

    const divMap = new Map(divRows.map((div) => [div.id, div]));
    return {
      code: row.ticketCode,
      title: row.title,
      status: row.status as TicketStatus,
      category: catRows[0] ?? { id: row.categoryId, name: "Unknown" },
      fromDivision: divMap.get(fromDivisionId) ?? { id: fromDivisionId, name: "Unknown" },
      toDivision: divMap.get(row.destinationDivisionId) ?? {
        id: row.destinationDivisionId,
        name: "Unknown",
      },
      createdById: row.createdById,
      assigneeId: row.assigneeId,
      destinationDivisionId: row.destinationDivisionId,
      lastUpdatedAt: row.updatedAt,
    };
  },
};

export function createTicketMonitorService(
  repository: TicketMonitorRepository,
): TicketMonitorService {
  return {
    async getStatusByCode(actor, rawCode) {
      const normalizedCode = rawCode.trim().toUpperCase();
      const record = await repository.findByCode(normalizedCode);

      if (!record || !isTicketVisibleToActor(actor, record)) {
        throw notFoundError(NOT_FOUND_OR_NO_ACCESS_MSG);
      }

      return {
        code: record.code,
        title: record.title,
        status: record.status,
        category: record.category,
        fromDivision: record.fromDivision,
        toDivision: record.toDivision,
        lastUpdatedAt: record.lastUpdatedAt.toISOString(),
      };
    },
  };
}

export const ticketMonitorService = createTicketMonitorService(drizzleTicketMonitorRepository);
