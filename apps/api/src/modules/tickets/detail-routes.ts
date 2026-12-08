import { IdParamSchema } from "@fasticket/shared";
import { Elysia } from "elysia";
import { authorizeRequest, type SessionResolver } from "../../shared/auth";
import { createRequestId, extractRequestMeta } from "../../shared/http";
import { resolveActorFromSession } from "../users/service";
import { type TicketDetailService, ticketDetailService } from "./detail-service";

function sanitizeFilename(name: string): string {
  return name.replaceAll(/["\\\r\n]/g, "_");
}

export function createTicketDetailRoutes(
  detailService: TicketDetailService = ticketDetailService,
  resolveSession: SessionResolver = resolveActorFromSession,
) {
  return new Elysia({ name: "ticket-detail-routes", prefix: "/api/v1" })
    .get(
      "/tickets/:id",
      async ({ request, params }) => {
        const actor = await authorizeRequest(request, "ticket", "read", resolveSession);
        const ticket = await detailService.getTicketDetail(actor, params.id);
        return { data: ticket };
      },
      { params: IdParamSchema },
    )
    .post(
      "/tickets/:id/acknowledge",
      async ({ request, params }) => {
        const actor = await authorizeRequest(request, "ticket", "update", resolveSession);
        const meta = extractRequestMeta(request, createRequestId());
        const updated = await detailService.acknowledgeTicket(actor, params.id, meta);
        return { data: updated };
      },
      { params: IdParamSchema },
    )
    .get(
      "/attachments/:id",
      async ({ request, params }) => {
        const actor = await authorizeRequest(request, "ticket", "read", resolveSession);
        const file = await detailService.downloadAttachment(actor, params.id);
        const safeName = sanitizeFilename(file.originalName);
        return new Response(new Blob([file.bytes.buffer as ArrayBuffer], { type: file.mimeType }), {
          status: 200,
          headers: {
            "content-type": file.mimeType,
            "content-disposition": `attachment; filename="${safeName}"`,
            "x-content-type-options": "nosniff",
            "cache-control": "private, no-store",
          },
        });
      },
      { params: IdParamSchema },
    );
}

export const ticketDetailRoutes = createTicketDetailRoutes();
