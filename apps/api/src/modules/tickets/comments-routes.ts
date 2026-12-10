import { CreateTicketCommentInputSchema, IdParamSchema, SortOrderSchema } from "@fasticket/shared";
import { Elysia, t } from "elysia";
import { authorizeRequest, type SessionResolver } from "../../shared/auth";
import { validationError } from "../../shared/errors";
import { createRequestId, extractRequestMeta } from "../../shared/http";
import { resolveActorFromSession } from "../users/service";
import { type TicketCommentsService, ticketCommentsService } from "./comments-service";

const ALLOWED_COMMENT_QUERY_KEYS = new Set(["page", "pageSize", "order"]);

const ListCommentsRouteQuerySchema = t.Object(
  {
    page: t.Optional(t.Numeric({ minimum: 1, multipleOf: 1 })),
    pageSize: t.Optional(t.Numeric({ minimum: 1, maximum: 100, multipleOf: 1 })),
    order: t.Optional(SortOrderSchema),
  },
  { additionalProperties: false },
);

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

function assertAllowedCommentQueryKeys(request: Request): void {
  const url = new URL(request.url);
  const unknown: Array<{ field: string; message: string }> = [];
  for (const key of url.searchParams.keys()) {
    if (!ALLOWED_COMMENT_QUERY_KEYS.has(key)) {
      unknown.push({ field: key, message: "Parameter query tidak dikenal." });
    }
  }
  if (unknown.length > 0) {
    throw validationError("Validasi gagal.", unknown);
  }
}

export function createTicketCommentsRoutes(
  service: TicketCommentsService = ticketCommentsService,
  resolveSession: SessionResolver = resolveActorFromSession,
) {
  return new Elysia({ name: "ticket-comments-routes", prefix: "/api/v1/tickets" })
    .get(
      "/:id/comments",
      async ({ request, params, query }) => {
        const actor = await authorizeRequest(request, "ticket", "read", resolveSession);
        assertAllowedCommentQueryKeys(request);
        assertIntegerPagination(query.page, query.pageSize);
        return service.listComments(actor, params.id, query);
      },
      { params: IdParamSchema, query: ListCommentsRouteQuerySchema },
    )
    .post(
      "/:id/comments",
      async ({ request, params, body, set }) => {
        const actor = await authorizeRequest(request, "ticket", "update", resolveSession);
        const meta = extractRequestMeta(request, createRequestId());
        const data = await service.addComment(actor, params.id, body.body, meta);
        set.status = 201;
        return { data };
      },
      { params: IdParamSchema, body: CreateTicketCommentInputSchema },
    );
}

export const ticketCommentsRoutes = createTicketCommentsRoutes();
