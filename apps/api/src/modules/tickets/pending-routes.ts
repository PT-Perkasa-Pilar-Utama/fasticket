import { IdParamSchema, PendingTicketInputSchema } from "@fasticket/shared";
import { Elysia } from "elysia";
import { authorizeRequest, type SessionResolver } from "../../shared/auth";
import { createRequestId, extractRequestMeta } from "../../shared/http";
import { resolveActorFromSession } from "../users/service";
import { type TicketPendingService, ticketPendingService } from "./pending-service";

export function createTicketPendingRoutes(
  service: TicketPendingService = ticketPendingService,
  resolveSession: SessionResolver = resolveActorFromSession,
) {
  return new Elysia({ name: "ticket-pending-routes", prefix: "/api/v1/tickets" })
    .post(
      "/:id/pending",
      async ({ request, params, body }) => {
        const actor = await authorizeRequest(request, "ticket", "update", resolveSession);
        const meta = extractRequestMeta(request, createRequestId());
        const data = await service.markPending(actor, params.id, body, meta);
        return { data };
      },
      { params: IdParamSchema, body: PendingTicketInputSchema },
    )
    .post(
      "/:id/resume",
      async ({ request, params }) => {
        const actor = await authorizeRequest(request, "ticket", "update", resolveSession);
        const meta = extractRequestMeta(request, createRequestId());
        const data = await service.resumeTicket(actor, params.id, meta);
        return { data };
      },
      { params: IdParamSchema },
    );
}

export const ticketPendingRoutes = createTicketPendingRoutes();
