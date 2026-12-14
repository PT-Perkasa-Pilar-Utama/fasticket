import { IdParamSchema } from "@fasticket/shared";
import { Elysia } from "elysia";
import { authorizeRequest, type SessionResolver } from "../../shared/auth";
import { createRequestId, extractRequestMeta } from "../../shared/http";
import { resolveActorFromSession } from "../users/service";
import { type TicketDeleteService, ticketDeleteService } from "./delete-service";

export function createTicketDeleteRoutes(
  service: TicketDeleteService = ticketDeleteService,
  resolveSession: SessionResolver = resolveActorFromSession,
) {
  return new Elysia({ name: "ticket-delete-routes", prefix: "/api/v1/tickets" }).delete(
    "/:id",
    async ({ request, params, set }) => {
      const actor = await authorizeRequest(request, "ticket", "delete", resolveSession);
      const meta = extractRequestMeta(request, createRequestId());
      await service.deleteTicket(actor, params.id, meta);
      set.status = 204;
      return null;
    },
    { params: IdParamSchema },
  );
}

export const ticketDeleteRoutes = createTicketDeleteRoutes();
