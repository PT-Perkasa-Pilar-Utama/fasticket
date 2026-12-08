import {
  type ApiCollection,
  buildPaginationMeta,
  type CategoryDto,
  type CreateCategoryInput,
  DEFAULT_PAGE,
  DEFAULT_PAGE_SIZE,
  ERROR_CODES,
  type ListCategoriesQuery,
  type UpdateCategoryInput,
} from "@fasticket/shared";
import type { Actor } from "../../shared/auth";
import type { DbExecutor } from "../../shared/db/client";
import { DomainError, notFoundError } from "../../shared/errors";
import type { RequestMeta } from "../../shared/http";
import { type RecordAuditInput, recordAudit } from "../audit/service";
import { hasActiveTicketsForCategory } from "../tickets/service";
import { type CategoriesRepository, drizzleCategoriesRepository } from "./categories-repository";

export interface CategoriesServiceDeps {
  repository: CategoriesRepository;
  hasActiveTicketsForCategory: (categoryId: string, tx?: DbExecutor) => Promise<boolean>;
  recordAudit: (input: RecordAuditInput, tx?: DbExecutor) => Promise<void>;
}

export interface CategoriesService {
  listCategories(query: ListCategoriesQuery): Promise<ApiCollection<CategoryDto>>;
  createCategory(actor: Actor, input: CreateCategoryInput, meta: RequestMeta): Promise<CategoryDto>;
  updateCategory(
    actor: Actor,
    id: string,
    input: UpdateCategoryInput,
    meta: RequestMeta,
  ): Promise<CategoryDto>;
  deleteCategory(actor: Actor, id: string, meta: RequestMeta): Promise<void>;
}

export function createCategoriesService(deps: CategoriesServiceDeps): CategoriesService {
  return {
    async listCategories(query) {
      const page = query.page ?? DEFAULT_PAGE;
      const pageSize = query.pageSize ?? DEFAULT_PAGE_SIZE;
      const sort = query.sort ?? "createdAt";
      const order = query.order ?? "desc";

      const result = await deps.repository.listCategories({
        q: query.q,
        page,
        pageSize,
        sort,
        order,
      });

      return {
        data: result.items,
        meta: buildPaginationMeta(page, pageSize, result.total),
      };
    },

    async createCategory(actor, input, meta) {
      return deps.repository.runInTransaction(async (tx) => {
        const created = await deps.repository.insertCategory(input.name, tx);
        await deps.recordAudit(
          {
            actorUserId: actor.userId,
            action: "category.created",
            entityType: "category",
            entityId: created.id,
            metadata: { name: created.name },
            ipAddress: meta.ipAddress,
            userAgent: meta.userAgent,
          },
          tx,
        );
        return created;
      });
    },

    async updateCategory(actor, id, input, meta) {
      const existing = await deps.repository.findCategoryById(id);
      if (!existing) throw notFoundError("Kategori tidak ditemukan.");

      return deps.repository.runInTransaction(async (tx) => {
        const updated = await deps.repository.updateCategory(id, input.name, new Date(), tx);
        if (!updated) throw notFoundError("Kategori tidak ditemukan.");
        await deps.recordAudit(
          {
            actorUserId: actor.userId,
            action: "category.updated",
            entityType: "category",
            entityId: id,
            metadata: { previousName: existing.name, name: updated.name },
            ipAddress: meta.ipAddress,
            userAgent: meta.userAgent,
          },
          tx,
        );
        return updated;
      });
    },

    async deleteCategory(actor, id, meta) {
      await deps.repository.runInTransaction(async (tx) => {
        // Lock the category row FOR UPDATE so concurrent ticket creation
        // (which acquires FOR SHARE) cannot commit against an archived category.
        const existing = await deps.repository.lockActiveCategoryForDelete(id, tx);
        if (!existing) throw notFoundError("Kategori tidak ditemukan.");

        if (await deps.hasActiveTicketsForCategory(id, tx)) {
          throw new DomainError(
            ERROR_CODES.CATEGORY_HAS_ACTIVE_TICKETS,
            409,
            "This Category still has Active Ticket",
          );
        }

        await deps.repository.softDeleteCategory(id, new Date(), tx);
        await deps.recordAudit(
          {
            actorUserId: actor.userId,
            action: "category.deleted",
            entityType: "category",
            entityId: id,
            metadata: { name: existing.name },
            ipAddress: meta.ipAddress,
            userAgent: meta.userAgent,
          },
          tx,
        );
      });
    },
  };
}

export const categoriesService: CategoriesService = createCategoriesService({
  repository: drizzleCategoriesRepository,
  hasActiveTicketsForCategory,
  recordAudit,
});
