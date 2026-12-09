import { IdParamSchema, SetTicketPriorityInputSchema } from "@fasticket/shared";
import { Elysia } from "elysia";
import { authorizeRequest, type SessionResolver } from "../../shared/auth";
import { createRequestId, extractRequestMeta } from "../../shared/http";
import { resolveActorFromSession } from "../users/service";
import { type TicketPriorityService, ticketPriorityService } from "./priority-service";

export function createTicketPriorityRoutes(
  service: TicketPriorityService = ticketPriorityService,
  resolveSession: SessionResolver = resolveActorFromSession,
) {
  return new Elysia({ name: "ticket-priority-routes", prefix: "/api/v1/tickets" }).post(
    "/:id/priority",
    async ({ request, params, body }) => {
      const actor = await authorizeRequest(request, "ticket", "set_priority", resolveSession);
      const meta = extractRequestMeta(request, createRequestId());
      const updated = await service.setPriority(actor, params.id, body.priority, meta);
      return { data: updated };
    },
    { params: IdParamSchema, body: SetTicketPriorityInputSchema },
  );
}

export const ticketPriorityRoutes = createTicketPriorityRoutes();
