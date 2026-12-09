import { IdParamSchema } from "@fasticket/shared";
import { Elysia, t } from "elysia";
import { authenticateRequest, type SessionResolver } from "../../shared/auth";
import { validationError } from "../../shared/errors";
import { resolveActorFromSession } from "../users/service";
import { type NotificationsService, notificationsService } from "./service";

export interface NotificationsRoutesDeps {
  service: NotificationsService;
  resolveSession: SessionResolver;
}

const ALLOWED_LIST_QUERY_KEYS = new Set(["page", "pageSize", "unreadOnly"]);

const ListNotificationsRouteQuerySchema = t.Object(
  {
    page: t.Optional(t.Numeric({ minimum: 1, multipleOf: 1 })),
    pageSize: t.Optional(t.Numeric({ minimum: 1, maximum: 100, multipleOf: 1 })),
    unreadOnly: t.Optional(t.BooleanString()),
  },
  { additionalProperties: false },
);

function assertIntegerPagination(page: number | undefined, pageSize: number | undefined): void {
  const fields: Array<{ field: string; message: string }> = [];
  if (page !== undefined && !Number.isInteger(page)) {
    fields.push({ field: "page", message: "Halaman harus berupa bilangan bulat." });
  }
  if (pageSize !== undefined && !Number.isInteger(pageSize)) {
    fields.push({ field: "pageSize", message: "Ukuran halaman harus berupa bilangan bulat." });
  }
  if (fields.length > 0) {
    throw validationError("Parameter paginasi tidak valid.", fields);
  }
}

function assertAllowedNotificationQueryKeys(request: Request): void {
  const url = new URL(request.url);
  const unknownFields: Array<{ field: string; message: string }> = [];
  for (const key of url.searchParams.keys()) {
    if (!ALLOWED_LIST_QUERY_KEYS.has(key)) {
      unknownFields.push({ field: key, message: "Unknown query parameter" });
    }
  }
  if (unknownFields.length > 0) {
    throw validationError("Validation failed", unknownFields);
  }
}

export function createNotificationsRoutes(deps: NotificationsRoutesDeps) {
  return new Elysia({ name: "notifications-routes", prefix: "/api/v1/notifications" })
    .get(
      "",
      async ({ request, query }) => {
        const actor = await authenticateRequest(request, deps.resolveSession);
        assertAllowedNotificationQueryKeys(request);
        assertIntegerPagination(query.page, query.pageSize);
        return deps.service.list(actor, query);
      },
      { query: ListNotificationsRouteQuerySchema },
    )
    .get("/unread-count", async ({ request }) => {
      const actor = await authenticateRequest(request, deps.resolveSession);
      const data = await deps.service.unreadCount(actor);
      return { data };
    })
    .post("/read-all", async ({ request }) => {
      const actor = await authenticateRequest(request, deps.resolveSession);
      const data = await deps.service.markAllRead(actor);
      return { data };
    })
    .post(
      "/:id/read",
      async ({ request, params }) => {
        const actor = await authenticateRequest(request, deps.resolveSession);
        const data = await deps.service.markRead(actor, params.id);
        return { data };
      },
      { params: IdParamSchema },
    );
}

export const notificationsRoutes = createNotificationsRoutes({
  service: notificationsService,
  resolveSession: resolveActorFromSession,
});
