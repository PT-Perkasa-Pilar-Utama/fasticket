import { IdParamSchema } from "@fasticket/shared";
import { Elysia } from "elysia";
import { authorizeRequest, type SessionResolver } from "../../shared/auth";
import { createRequestId, extractRequestMeta } from "../../shared/http";
import { resolveActorFromSession } from "../users/service";
import { type TicketAttachmentService, ticketAttachmentService } from "./attachment-service";

export function createTicketAttachmentRoutes(
  service: TicketAttachmentService = ticketAttachmentService,
  resolveSession: SessionResolver = resolveActorFromSession,
) {
  return new Elysia({ name: "ticket-attachment-routes", prefix: "/api/v1/tickets" }).post(
    "/:id/attachments",
    async ({ request, params, set }) => {
      const actor = await authorizeRequest(request, "ticket", "update", resolveSession);
      const form = await request.formData();
      const files: File[] = [];
      for (const item of form.getAll("attachments")) {
        if (item instanceof File && item.size > 0) {
          files.push(item as unknown as File);
        }
      }
      const meta = extractRequestMeta(request, createRequestId());
      const data = await service.addAttachments(actor, params.id, files, meta);
      set.status = 201;
      return { data };
    },
    { params: IdParamSchema },
  );
}

export const ticketAttachmentRoutes = createTicketAttachmentRoutes();
