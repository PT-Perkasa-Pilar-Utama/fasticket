import {
  CategorySortFieldSchema,
  CreateCategoryInputSchema,
  IdParamSchema,
  MAX_PAGE_SIZE,
  SortOrderSchema,
  UpdateCategoryInputSchema,
} from "@fasticket/shared";
import { Elysia, t } from "elysia";
import { authorizeRequest, type SessionResolver } from "../../shared/auth";
import { createRequestId, extractRequestMeta } from "../../shared/http";
import { resolveActorFromSession } from "../users/service";
import { type CategoriesService, categoriesService } from "./categories-service";

const CategoriesListRouteQuerySchema = t.Object(
  {
    q: t.Optional(t.String({ minLength: 1, maxLength: 160 })),
    page: t.Optional(t.Numeric({ minimum: 1 })),
    pageSize: t.Optional(t.Numeric({ minimum: 1, maximum: MAX_PAGE_SIZE })),
    sort: t.Optional(CategorySortFieldSchema),
    order: t.Optional(SortOrderSchema),
  },
  { additionalProperties: false },
);

export function createCategoriesRoutes(
  service: CategoriesService = categoriesService,
  resolveSession: SessionResolver = resolveActorFromSession,
) {
  return new Elysia({ name: "categories-routes", prefix: "/api/v1/categories" })
    .get(
      "/",
      async ({ request, query }) => {
        await authorizeRequest(request, "category", "read", resolveSession);
        return service.listCategories(query);
      },
      { query: CategoriesListRouteQuerySchema },
    )
    .post(
      "/",
      async ({ request, body, set }) => {
        const actor = await authorizeRequest(request, "category", "create", resolveSession);
        const meta = extractRequestMeta(request, createRequestId());
        const created = await service.createCategory(actor, body, meta);
        set.status = 201;
        return { data: created };
      },
      { body: CreateCategoryInputSchema },
    )
    .patch(
      "/:id",
      async ({ request, params, body }) => {
        const actor = await authorizeRequest(request, "category", "update", resolveSession);
        const meta = extractRequestMeta(request, createRequestId());
        const updated = await service.updateCategory(actor, params.id, body, meta);
        return { data: updated };
      },
      { params: IdParamSchema, body: UpdateCategoryInputSchema },
    )
    .delete(
      "/:id",
      async ({ request, params, set }) => {
        const actor = await authorizeRequest(request, "category", "delete", resolveSession);
        const meta = extractRequestMeta(request, createRequestId());
        await service.deleteCategory(actor, params.id, meta);
        set.status = 204;
        return null;
      },
      { params: IdParamSchema },
    );
}

export const categoriesRoutes = createCategoriesRoutes();
