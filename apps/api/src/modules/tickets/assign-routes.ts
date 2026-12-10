import { AssignTicketInputSchema, IdParamSchema } from "@fasticket/shared";
import { Elysia } from "elysia";
import { authorizeRequest, type SessionResolver } from "../../shared/auth";
import { createRequestId, extractRequestMeta } from "../../shared/http";
import { resolveActorFromSession } from "../users/service";
import { type TicketAssignService, ticketAssignService } from "./assign-service";

export function createTicketAssignRoutes(
  service: TicketAssignService = ticketAssignService,
  resolveSession: SessionResolver = resolveActorFromSession,
) {
  return new Elysia({ name: "ticket-assign-routes", prefix: "/api/v1/tickets" })
    .get(
      "/:id/assignees",
      async ({ request, params }) => {
        const actor = await authorizeRequest(request, "ticket", "assign_member", resolveSession);
        const data = await service.listAssignableAgents(actor, params.id);
        return { data };
      },
      { params: IdParamSchema },
    )
    .post(
      "/:id/assign",
      async ({ request, params, body }) => {
        const actor = await authorizeRequest(request, "ticket", "assign_member", resolveSession);
        const meta = extractRequestMeta(request, createRequestId());
        const updated = await service.assignTicket(actor, params.id, body.assigneeId, meta);
        return { data: updated };
      },
      { params: IdParamSchema, body: AssignTicketInputSchema },
    );
}

export const ticketAssignRoutes = createTicketAssignRoutes();
