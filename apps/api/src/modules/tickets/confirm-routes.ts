import { IdParamSchema } from "@fasticket/shared";
import { Elysia, t } from "elysia";
import { authorizeRequest, type SessionResolver } from "../../shared/auth";
import { validationError } from "../../shared/errors";
import { createRequestId, extractRequestMeta } from "../../shared/http";
import { resolveActorFromSession } from "../users/service";
import { type TicketConfirmService, ticketConfirmService } from "./confirm-service";

function parseConfirmBody(raw: unknown): boolean {
  if (!raw || typeof raw !== "object" || Array.isArray(raw)) {
    throw validationError("Validasi gagal.", [
      { field: "completed", message: "Field completed wajib berupa boolean." },
    ]);
  }
  const record = raw as Record<string, unknown>;
  const unknownFields = Object.keys(record)
    .filter((key) => key !== "completed")
    .map((key) => ({ field: key, message: "Field tidak dikenal." }));
  if (unknownFields.length > 0) {
    throw validationError("Validasi gagal.", unknownFields);
  }
  if (typeof record.completed !== "boolean") {
    throw validationError("Validasi gagal.", [
      { field: "completed", message: "Field completed wajib berupa boolean." },
    ]);
  }
  return record.completed;
}

export function createTicketConfirmRoutes(
  service: TicketConfirmService = ticketConfirmService,
  resolveSession: SessionResolver = resolveActorFromSession,
) {
  return new Elysia({ name: "ticket-confirm-routes", prefix: "/api/v1/tickets" }).post(
    "/:id/confirm",
    async ({ request, params, body }) => {
      const actor = await authorizeRequest(request, "ticket", "read", resolveSession);
      const completed = parseConfirmBody(body);
      const meta = extractRequestMeta(request, createRequestId());
      const data = await service.confirmTicket(actor, params.id, completed, meta);
      return { data };
    },
    { params: IdParamSchema, body: t.Unknown() },
  );
}

export const ticketConfirmRoutes = createTicketConfirmRoutes();
