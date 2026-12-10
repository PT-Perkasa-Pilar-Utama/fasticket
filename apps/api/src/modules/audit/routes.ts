import {
  AUDIT_MAX_PAGE_SIZE,
  IsoDateStringSchema,
  SortOrderSchema,
  UuidStringSchema,
} from "@fasticket/shared";
import { Elysia, t } from "elysia";
import { authenticateRequest, type SessionResolver } from "../../shared/auth";
import { validationError } from "../../shared/errors";
import { resolveActorFromSession } from "../users/service";
import { type AuditQueryService, auditQueryService } from "./query-service";

const ALLOWED_AUDIT_QUERY_KEYS = new Set([
  "from",
  "to",
  "actorId",
  "action",
  "entityType",
  "entityId",
  "page",
  "pageSize",
  "order",
]);

const ListAuditRouteQuerySchema = t.Object(
  {
    from: t.Optional(IsoDateStringSchema),
    to: t.Optional(IsoDateStringSchema),
    actorId: t.Optional(UuidStringSchema),
    action: t.Optional(t.String({ minLength: 1, maxLength: 80 })),
    entityType: t.Optional(t.String({ minLength: 1, maxLength: 40 })),
    entityId: t.Optional(UuidStringSchema),
    page: t.Optional(t.Numeric({ minimum: 1, multipleOf: 1 })),
    pageSize: t.Optional(t.Numeric({ minimum: 1, maximum: AUDIT_MAX_PAGE_SIZE, multipleOf: 1 })),
    order: t.Optional(SortOrderSchema),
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

function assertAllowedAuditQueryKeys(request: Request): void {
  const url = new URL(request.url);
  const unknown: Array<{ field: string; message: string }> = [];
  for (const key of url.searchParams.keys()) {
    if (!ALLOWED_AUDIT_QUERY_KEYS.has(key)) {
      unknown.push({ field: key, message: "Parameter query tidak dikenal." });
    }
  }
  if (unknown.length > 0) {
    throw validationError("Validasi gagal.", unknown);
  }
}

export function createAuditRoutes(
  service: AuditQueryService = auditQueryService,
  resolveSession: SessionResolver = resolveActorFromSession,
) {
  return new Elysia({ name: "audit-routes", prefix: "/api/v1" }).get(
    "/audit",
    async ({ request, query }) => {
      const actor = await authenticateRequest(request, resolveSession);
      assertAllowedAuditQueryKeys(request);
      assertIntegerPagination(query.page, query.pageSize);
      return service.listAuditLogs(actor, query);
    },
    { query: ListAuditRouteQuerySchema },
  );
}

export const auditRoutes = createAuditRoutes();
