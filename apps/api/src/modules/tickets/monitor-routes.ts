import { TicketCodeParamSchema } from "@fasticket/shared";
import { Elysia } from "elysia";
import { authorizeRequest, type SessionResolver } from "../../shared/auth";
import { resolveActorFromSession } from "../users/service";
import { type TicketMonitorService, ticketMonitorService } from "./monitor-service";

export function createTicketMonitorRoutes(
  service: TicketMonitorService = ticketMonitorService,
  resolveSession: SessionResolver = resolveActorFromSession,
) {
  return new Elysia({ name: "ticket-monitor-routes", prefix: "/api/v1/tickets" }).get(
    "/by-code/:code",
    async ({ request, params }) => {
      const actor = await authorizeRequest(request, "ticket", "read", resolveSession);
      const data = await service.getStatusByCode(actor, params.code);
      return { data };
    },
    { params: TicketCodeParamSchema },
  );
}

export const ticketMonitorRoutes = createTicketMonitorRoutes();
