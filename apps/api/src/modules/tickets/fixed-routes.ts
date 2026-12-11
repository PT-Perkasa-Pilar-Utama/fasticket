import { IdParamSchema } from "@fasticket/shared";
import { Elysia } from "elysia";
import { authorizeRequest, type SessionResolver } from "../../shared/auth";
import { createRequestId, extractRequestMeta } from "../../shared/http";
import { resolveActorFromSession } from "../users/service";
import { type TicketFixedService, ticketFixedService } from "./fixed-service";

export function createTicketFixedRoutes(
  service: TicketFixedService = ticketFixedService,
  resolveSession: SessionResolver = resolveActorFromSession,
) {
  return new Elysia({ name: "ticket-fixed-routes", prefix: "/api/v1/tickets" }).post(
    "/:id/fixed",
    async ({ request, params }) => {
      const actor = await authorizeRequest(request, "ticket", "update", resolveSession);
      const meta = extractRequestMeta(request, createRequestId());
      const data = await service.markFixed(actor, params.id, meta);
      return { data };
    },
    { params: IdParamSchema },
  );
}

export const ticketFixedRoutes = createTicketFixedRoutes();
