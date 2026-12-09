import { TICKET_LIST_PAGE_SIZE } from "@fasticket/shared";
import type { TicketFilters } from "./api";

export function buildTicketQuery(page: number, filters: TicketFilters = {}) {
  return {
    page,
    pageSize: TICKET_LIST_PAGE_SIZE,
    q: filters.q?.trim() || undefined,
    status: filters.status || undefined,
    categoryId: filters.categoryId || undefined,
    sort: filters.sort || undefined,
    order: filters.order || undefined,
  };
}
