import { ConfirmTicketInputSchema, IdParamSchema } from "@fasticket/shared";
import { Elysia } from "elysia";
import { authorizeRequest, type SessionResolver } from "../../shared/auth";
import { createRequestId, extractRequestMeta } from "../../shared/http";
import { resolveActorFromSession } from "../users/service";
import { type TicketConfirmService, ticketConfirmService } from "./confirm-service";

export function createTicketConfirmRoutes(
  service: TicketConfirmService = ticketConfirmService,
  resolveSession: SessionResolver = resolveActorFromSession,
) {
  return new Elysia({ name: "ticket-confirm-routes", prefix: "/api/v1/tickets" }).post(
    "/:id/confirm",
    async ({ request, params, body }) => {
      const actor = await authorizeRequest(request, "ticket", "read", resolveSession);
      const meta = extractRequestMeta(request, createRequestId());
      const data = await service.confirmTicket(actor, params.id, body.completed, meta);
      return { data };
    },
    { params: IdParamSchema, body: ConfirmTicketInputSchema },
  );
}

export const ticketConfirmRoutes = createTicketConfirmRoutes();
