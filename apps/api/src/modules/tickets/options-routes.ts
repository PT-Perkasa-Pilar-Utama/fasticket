import { MAX_PAGE_SIZE } from "@fasticket/shared";
import { Elysia, t } from "elysia";
import { type Actor, authenticateRequest, type SessionResolver } from "../../shared/auth";
import { forbiddenError, validationError } from "../../shared/errors";
import { resolveActorFromSession } from "../users/service";
import { type TicketOptionsService, ticketOptionsService } from "./options-service";

const ALLOWED_QUERY_KEYS = new Set(["page", "pageSize"]);

const TicketOptionsRouteQuerySchema = t.Object(
  {
    page: t.Optional(t.Numeric({ minimum: 1, multipleOf: 1 })),
    pageSize: t.Optional(t.Numeric({ minimum: 1, maximum: MAX_PAGE_SIZE, multipleOf: 1 })),
  },
  { additionalProperties: false },
);

function assertHasAnyPermission(actor: Actor, requiredPermissions: readonly string[]): void {
  const allowed = requiredPermissions.some((key) => actor.permissions.has(key));
  if (!allowed) {
    throw forbiddenError();
  }
}

function assertAllowedOptionQueryKeys(request: Request): void {
  const url = new URL(request.url);
  const unknownFields: Array<{ field: string; message: string }> = [];
  for (const key of url.searchParams.keys()) {
    if (!ALLOWED_QUERY_KEYS.has(key)) {
      unknownFields.push({ field: key, message: "Parameter kueri tidak dikenali." });
    }
  }
  if (unknownFields.length > 0) {
    throw validationError("Parameter kueri tidak valid.", unknownFields);
  }
}

function assertIntegerPagination(page: number | undefined, pageSize: number | undefined): void {
  const fields: Array<{ field: string; message: string }> = [];
  if (page !== undefined && !Number.isInteger(page)) {
    fields.push({ field: "page", message: "Halaman harus berupa bilangan bulat." });
  }
  if (pageSize !== undefined && !Number.isInteger(pageSize)) {
    fields.push({ field: "pageSize", message: "Ukuran halaman harus berupa bilangan bulat." });
  }
  if (fields.length > 0) {
    throw validationError("Parameter paginasi tidak valid.", fields);
  }
}

export function createTicketOptionsRoutes(
  service: TicketOptionsService = ticketOptionsService,
  resolveSession: SessionResolver = resolveActorFromSession,
) {
  return new Elysia({ name: "ticket-options-routes", prefix: "/api/v1/ticket-options" })
    .get(
      "/categories",
      async ({ request, query }) => {
        const actor = await authenticateRequest(request, resolveSession);
        assertHasAnyPermission(actor, ["ticket.read", "ticket.create"]);
        assertAllowedOptionQueryKeys(request);
        assertIntegerPagination(query.page, query.pageSize);
        return service.listCategories(query);
      },
      { query: TicketOptionsRouteQuerySchema },
    )
    .get(
      "/divisions",
      async ({ request, query }) => {
        const actor = await authenticateRequest(request, resolveSession);
        assertHasAnyPermission(actor, ["ticket.create"]);
        assertAllowedOptionQueryKeys(request);
        assertIntegerPagination(query.page, query.pageSize);
        return service.listDivisions(query);
      },
      { query: TicketOptionsRouteQuerySchema },
    )
    .get(
      "/projects",
      async ({ request, query }) => {
        const actor = await authenticateRequest(request, resolveSession);
        assertHasAnyPermission(actor, ["ticket.create"]);
        assertAllowedOptionQueryKeys(request);
        assertIntegerPagination(query.page, query.pageSize);
        return service.listProjects(query);
      },
      { query: TicketOptionsRouteQuerySchema },
    );
}

export const ticketOptionsRoutes = createTicketOptionsRoutes();
