import {
  CreateDivisionInputSchema,
  DivisionSortFieldSchema,
  IdParamSchema,
  MAX_PAGE_SIZE,
  SortOrderSchema,
  UpdateDivisionInputSchema,
} from "@fasticket/shared";
import { Elysia, t } from "elysia";
import { authorizeRequest, type SessionResolver } from "../../shared/auth";
import { createRequestId, extractRequestMeta } from "../../shared/http";
import { resolveActorFromSession } from "../users/service";
import { type DivisionsService, divisionsService } from "./divisions-service";

const DivisionsListRouteQuerySchema = t.Object(
  {
    q: t.Optional(t.String({ minLength: 1, maxLength: 120 })),
    page: t.Optional(t.Numeric({ minimum: 1 })),
    pageSize: t.Optional(t.Numeric({ minimum: 1, maximum: MAX_PAGE_SIZE })),
    sort: t.Optional(DivisionSortFieldSchema),
    order: t.Optional(SortOrderSchema),
  },
  { additionalProperties: false },
);

export function createDivisionsRoutes(
  service: DivisionsService = divisionsService,
  resolveSession: SessionResolver = resolveActorFromSession,
) {
  return new Elysia({ name: "divisions-routes", prefix: "/api/v1/divisions" })
    .get(
      "/",
      async ({ request, query }) => {
        await authorizeRequest(request, "division", "read", resolveSession);
        return service.listDivisions(query);
      },
      { query: DivisionsListRouteQuerySchema },
    )
    .post(
      "/",
      async ({ request, body, set }) => {
        const actor = await authorizeRequest(request, "division", "create", resolveSession);
        const meta = extractRequestMeta(request, createRequestId());
        const created = await service.createDivision(actor, body, meta);
        set.status = 201;
        return { data: created };
      },
      { body: CreateDivisionInputSchema },
    )
    .patch(
      "/:id",
      async ({ request, params, body }) => {
        const actor = await authorizeRequest(request, "division", "update", resolveSession);
        const meta = extractRequestMeta(request, createRequestId());
        const updated = await service.updateDivision(actor, params.id, body, meta);
        return { data: updated };
      },
      { params: IdParamSchema, body: UpdateDivisionInputSchema },
    )
    .delete(
      "/:id",
      async ({ request, params, set }) => {
        const actor = await authorizeRequest(request, "division", "delete", resolveSession);
        const meta = extractRequestMeta(request, createRequestId());
        await service.deleteDivision(actor, params.id, meta);
        set.status = 204;
        return null;
      },
      { params: IdParamSchema },
    );
}

export const divisionsRoutes = createDivisionsRoutes();
