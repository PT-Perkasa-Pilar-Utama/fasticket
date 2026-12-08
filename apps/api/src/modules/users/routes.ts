import {
  CreateUserInputSchema,
  IdParamSchema,
  MAX_PAGE_SIZE,
  SortOrderSchema,
  UpdateUserInputSchema,
  UserSortFieldSchema,
  UuidStringSchema,
} from "@fasticket/shared";
import { Elysia, t } from "elysia";
import { authorizeRequest, type SessionResolver } from "../../shared/auth";
import { createRequestId, extractRequestMeta } from "../../shared/http";
import { resolveActorFromSession, type UsersService, usersService } from "./service";

const UsersListRouteQuerySchema = t.Object(
  {
    q: t.Optional(t.String({ minLength: 1, maxLength: 120 })),
    roleId: t.Optional(UuidStringSchema),
    divisionId: t.Optional(UuidStringSchema),
    isActive: t.Optional(t.BooleanString()),
    page: t.Optional(t.Numeric({ minimum: 1 })),
    pageSize: t.Optional(t.Numeric({ minimum: 1, maximum: MAX_PAGE_SIZE })),
    sort: t.Optional(UserSortFieldSchema),
    order: t.Optional(SortOrderSchema),
  },
  { additionalProperties: false },
);

export function createUsersRoutes(
  service: UsersService = usersService,
  resolveSession: SessionResolver = resolveActorFromSession,
) {
  return new Elysia({ name: "users-routes", prefix: "/api/v1/users" })
    .get(
      "/",
      async ({ request, query }) => {
        await authorizeRequest(request, "user", "read", resolveSession);
        return service.listUsers(query);
      },
      { query: UsersListRouteQuerySchema },
    )
    .post(
      "/",
      async ({ request, body, set }) => {
        const actor = await authorizeRequest(request, "user", "create", resolveSession);
        const meta = extractRequestMeta(request, createRequestId());
        const created = await service.createUser(actor, body, meta);
        set.status = 201;
        return { data: created };
      },
      { body: CreateUserInputSchema },
    )
    .get(
      "/:id",
      async ({ request, params }) => {
        await authorizeRequest(request, "user", "read", resolveSession);
        const user = await service.getUserById(params.id);
        return { data: user };
      },
      { params: IdParamSchema },
    )
    .patch(
      "/:id",
      async ({ request, params, body }) => {
        const actor = await authorizeRequest(request, "user", "update", resolveSession);
        const meta = extractRequestMeta(request, createRequestId());
        const updated = await service.updateUser(actor, params.id, body, meta);
        return { data: updated };
      },
      { params: IdParamSchema, body: UpdateUserInputSchema },
    )
    .delete(
      "/:id",
      async ({ request, params, set }) => {
        const actor = await authorizeRequest(request, "user", "delete", resolveSession);
        const meta = extractRequestMeta(request, createRequestId());
        await service.deleteUser(actor, params.id, meta);
        set.status = 204;
        return null;
      },
      { params: IdParamSchema },
    );
}

export const usersRoutes = createUsersRoutes();
