import {
  type ApiCollection,
  buildPaginationMeta,
  DEFAULT_PAGE,
  DEFAULT_PAGE_SIZE,
  type TicketOptionItem,
  type TicketOptionsQuery,
} from "@fasticket/shared";
import {
  listActiveCategoryOptionsPage,
  listActiveDivisionOptionsPage,
  listActiveProjectOptionsPage,
  type PaginatedActiveOptions,
} from "../organization/service";

export interface TicketOptionsRepository {
  listCategoriesPage(page: number, pageSize: number): Promise<PaginatedActiveOptions>;
  listDivisionsPage(page: number, pageSize: number): Promise<PaginatedActiveOptions>;
  listProjectsPage(page: number, pageSize: number): Promise<PaginatedActiveOptions>;
}

export interface TicketOptionsService {
  listCategories(query: TicketOptionsQuery): Promise<ApiCollection<TicketOptionItem>>;
  listDivisions(query: TicketOptionsQuery): Promise<ApiCollection<TicketOptionItem>>;
  listProjects(query: TicketOptionsQuery): Promise<ApiCollection<TicketOptionItem>>;
}

export const organizationTicketOptionsRepository: TicketOptionsRepository = {
  listCategoriesPage(page, pageSize) {
    return listActiveCategoryOptionsPage(page, pageSize);
  },
  listDivisionsPage(page, pageSize) {
    return listActiveDivisionOptionsPage(page, pageSize);
  },
  listProjectsPage(page, pageSize) {
    return listActiveProjectOptionsPage(page, pageSize);
  },
};

function toOptionCollection(
  page: number,
  pageSize: number,
  result: PaginatedActiveOptions,
): ApiCollection<TicketOptionItem> {
  return {
    data: result.items.map((item) => ({ id: item.id, name: item.name })),
    meta: buildPaginationMeta(page, pageSize, result.total),
  };
}

export function createTicketOptionsService(
  repository: TicketOptionsRepository = organizationTicketOptionsRepository,
): TicketOptionsService {
  return {
    async listCategories(query) {
      const page = query.page ?? DEFAULT_PAGE;
      const pageSize = query.pageSize ?? DEFAULT_PAGE_SIZE;
      const result = await repository.listCategoriesPage(page, pageSize);
      return toOptionCollection(page, pageSize, result);
    },

    async listDivisions(query) {
      const page = query.page ?? DEFAULT_PAGE;
      const pageSize = query.pageSize ?? DEFAULT_PAGE_SIZE;
      const result = await repository.listDivisionsPage(page, pageSize);
      return toOptionCollection(page, pageSize, result);
    },

    async listProjects(query) {
      const page = query.page ?? DEFAULT_PAGE;
      const pageSize = query.pageSize ?? DEFAULT_PAGE_SIZE;
      const result = await repository.listProjectsPage(page, pageSize);
      return toOptionCollection(page, pageSize, result);
    },
  };
}

export const ticketOptionsService: TicketOptionsService = createTicketOptionsService();
