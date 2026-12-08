import {
  CreateRoleInputSchema,
  IdParamSchema,
  MAX_PAGE_SIZE,
  RoleSortFieldSchema,
  SetRolePermissionsInputSchema,
  SortOrderSchema,
  UpdateRoleInputSchema,
} from "@fasticket/shared";
import { Elysia, t } from "elysia";
import { authorizeRequest, type SessionResolver } from "../../shared/auth";
import { createRequestId, extractRequestMeta } from "../../shared/http";
import { type RolesService, rolesService } from "./roles-service";
import { resolveActorFromSession } from "./service";

const RolesListRouteQuerySchema = t.Object(
  {
    q: t.Optional(t.String({ minLength: 1, maxLength: 80 })),
    page: t.Optional(t.Numeric({ minimum: 1 })),
    pageSize: t.Optional(t.Numeric({ minimum: 1, maximum: MAX_PAGE_SIZE })),
    sort: t.Optional(RoleSortFieldSchema),
    order: t.Optional(SortOrderSchema),
  },
  { additionalProperties: false },
);

export function createRolesRoutes(
  service: RolesService = rolesService,
  resolveSession: SessionResolver = resolveActorFromSession,
) {
  return new Elysia({ name: "roles-routes", prefix: "/api/v1" })
    .get(
      "/roles",
      async ({ request, query }) => {
        await authorizeRequest(request, "role", "read", resolveSession);
        return service.listRoles(query);
      },
      { query: RolesListRouteQuerySchema },
    )
    .post(
      "/roles",
      async ({ request, body, set }) => {
        const actor = await authorizeRequest(request, "role", "create", resolveSession);
        const meta = extractRequestMeta(request, createRequestId());
        const created = await service.createRole(actor, body, meta);
        set.status = 201;
        return { data: created };
      },
      { body: CreateRoleInputSchema },
    )
    .get(
      "/roles/:id",
      async ({ request, params }) => {
        await authorizeRequest(request, "role", "read", resolveSession);
        const role = await service.getRoleById(params.id);
        return { data: role };
      },
      { params: IdParamSchema },
    )
    .patch(
      "/roles/:id",
      async ({ request, params, body }) => {
        const actor = await authorizeRequest(request, "role", "update", resolveSession);
        const meta = extractRequestMeta(request, createRequestId());
        const updated = await service.updateRole(actor, params.id, body, meta);
        return { data: updated };
      },
      { params: IdParamSchema, body: UpdateRoleInputSchema },
    )
    .delete(
      "/roles/:id",
      async ({ request, params, set }) => {
        const actor = await authorizeRequest(request, "role", "delete", resolveSession);
        const meta = extractRequestMeta(request, createRequestId());
        await service.deleteRole(actor, params.id, meta);
        set.status = 204;
        return null;
      },
      { params: IdParamSchema },
    )
    .put(
      "/roles/:id/permissions",
      async ({ request, params, body }) => {
        const actor = await authorizeRequest(request, "role", "assign_permission", resolveSession);
        const meta = extractRequestMeta(request, createRequestId());
        const updated = await service.setRolePermissions(actor, params.id, body, meta);
        return { data: updated };
      },
      { params: IdParamSchema, body: SetRolePermissionsInputSchema },
    )
    .get("/permissions", async ({ request }) => {
      await authorizeRequest(request, "role", "read", resolveSession);
      const data = await service.listPermissions();
      return { data };
    });
}

export const rolesRoutes = createRolesRoutes();
