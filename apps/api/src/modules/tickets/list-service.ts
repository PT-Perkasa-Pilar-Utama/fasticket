import {
  type ApiCollection,
  buildPaginationMeta,
  DEFAULT_PAGE,
  type ListTicketsQuery,
  TICKET_LIST_PAGE_SIZE,
  type TicketDto,
  type TicketSortField,
} from "@fasticket/shared";
import { count } from "drizzle-orm";
import type { Actor } from "../../shared/auth";
import { type DbExecutor, db } from "../../shared/db/client";
import { tickets } from "../../shared/db/schema";
import { buildTicketListWhere, buildTicketOrderBy } from "./query";
import { hydrateTicketDtos, TICKET_BASE_COLUMNS } from "./repository";

export interface NormalizedTicketListQuery {
  q?: string;
  status?: ListTicketsQuery["status"];
  categoryId?: string;
  divisionId?: string;
  priority?: ListTicketsQuery["priority"];
  sort: TicketSortField;
  order: "asc" | "desc";
  page: number;
  pageSize: number;
}

export interface TicketListRepository {
  listScopedTickets(
    actor: Actor,
    query: NormalizedTicketListQuery,
    executor?: DbExecutor,
  ): Promise<{ items: TicketDto[]; total: number }>;
}

export interface TicketListService {
  listTickets(actor: Actor, query: ListTicketsQuery): Promise<ApiCollection<TicketDto>>;
}

export const drizzleTicketListRepository: TicketListRepository = {
  async listScopedTickets(actor, query, executor = db) {
    const whereClause = buildTicketListWhere(actor, query);
    const orderClause = buildTicketOrderBy(query.sort, query.order);
    const offset = (query.page - 1) * query.pageSize;

    const [rows, totalRows] = await Promise.all([
      executor
        .select(TICKET_BASE_COLUMNS)
        .from(tickets)
        .where(whereClause)
        .orderBy(orderClause)
        .limit(query.pageSize)
        .offset(offset),
      executor.select({ total: count() }).from(tickets).where(whereClause),
    ]);

    return {
      items: await hydrateTicketDtos(rows, executor),
      total: Number(totalRows[0]?.total ?? 0),
    };
  },
};

export function createTicketListService(
  repository: TicketListRepository = drizzleTicketListRepository,
): TicketListService {
  return {
    async listTickets(actor, query) {
      const page = query.page ?? DEFAULT_PAGE;
      const pageSize = TICKET_LIST_PAGE_SIZE;
      const normalized: NormalizedTicketListQuery = {
        q: query.q?.trim() || undefined,
        status: query.status,
        categoryId: query.categoryId,
        divisionId: query.divisionId,
        priority: query.priority,
        sort: query.sort ?? "createdAt",
        order: query.order ?? "desc",
        page,
        pageSize,
      };

      const result = await repository.listScopedTickets(actor, normalized);
      return {
        data: result.items,
        meta: buildPaginationMeta(page, pageSize, result.total),
      };
    },
  };
}

export const ticketListService: TicketListService = createTicketListService();
