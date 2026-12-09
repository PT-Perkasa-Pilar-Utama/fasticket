import {
  type ApiFieldError,
  type ListTicketsQuery,
  ListTicketsQuerySchema,
  TICKET_LIST_PAGE_SIZE,
  UUID_PATTERN,
} from "@fasticket/shared";
import { Value } from "@sinclair/typebox/value";
import { Elysia, t } from "elysia";
import { authorizeRequest, type SessionResolver } from "../../shared/auth";
import { forbiddenError, validationError } from "../../shared/errors";
import { createRequestId, extractRequestMeta } from "../../shared/http";
import { resolveActorFromSession } from "../users/service";
import {
  type CreateTicketCommand,
  type CreateTicketService,
  ticketCreatorService,
} from "./create-service";
import { type TicketListService, ticketListService } from "./list-service";

const ALLOWED_TICKET_QUERY_KEYS = new Set([
  "q",
  "status",
  "categoryId",
  "divisionId",
  "priority",
  "sort",
  "order",
  "page",
  "pageSize",
]);

function assertAllowedTicketQueryKeys(request: Request): void {
  const url = new URL(request.url);
  const unknown: ApiFieldError[] = [];
  for (const key of url.searchParams.keys()) {
    if (!ALLOWED_TICKET_QUERY_KEYS.has(key)) {
      unknown.push({ field: key, message: `Unknown query parameter: ${key}` });
    }
  }
  if (unknown.length > 0) {
    throw validationError("Parameter query tidak valid.", unknown);
  }
}

// Keep the wire query type string-compatible with existing FE Eden callers while
// enforcing strict enum, UUID, range, and unknown-key validation via ListTicketsQuerySchema.
const TicketsListWireQuerySchema = t.Object({
  q: t.Optional(t.String()),
  status: t.Optional(t.String()),
  categoryId: t.Optional(t.String()),
  divisionId: t.Optional(t.String()),
  priority: t.Optional(t.String()),
  sort: t.Optional(t.String()),
  order: t.Optional(t.String()),
  page: t.Optional(t.Numeric()),
  pageSize: t.Optional(t.Numeric()),
});

function parseTicketsListQuery(raw: Record<string, unknown>): ListTicketsQuery {
  const cleaned: Record<string, unknown> = {};
  for (const [key, value] of Object.entries(raw)) {
    if (value !== undefined) cleaned[key] = value;
  }
  if (!Value.Check(ListTicketsQuerySchema, cleaned)) {
    const fields: ApiFieldError[] = [...Value.Errors(ListTicketsQuerySchema, cleaned)].map(
      (err) => ({
        field: err.path.replace(/^\//, "") || "query",
        message: err.message,
      }),
    );
    throw validationError("Parameter query tidak valid.", fields);
  }
  return cleaned;
}

const UUID_REGEX = new RegExp(UUID_PATTERN);

interface FormReader {
  get(name: string): unknown;
  getAll(name: string): unknown[];
}

function readTrimmedField(form: FormReader, key: string): string {
  const raw = form.get(key);
  return typeof raw === "string" ? raw.trim() : "";
}

function validateTextField(
  field: string,
  value: string,
  min: number,
  max: number,
  requiredMsg: string,
  rangeMsg: string,
): ApiFieldError | null {
  if (value.length === 0) return { field, message: requiredMsg };
  if (value.length < min || value.length > max) return { field, message: rangeMsg };
  return null;
}

function validateRequiredUuid(
  field: string,
  value: string,
  requiredMsg: string,
  invalidMsg: string,
): ApiFieldError | null {
  if (value.length === 0) return { field, message: requiredMsg };
  if (!UUID_REGEX.test(value)) return { field, message: invalidMsg };
  return null;
}

function parseCreateTicketForm(form: FormReader): CreateTicketCommand {
  const title = readTrimmedField(form, "title");
  const description = readTrimmedField(form, "description");
  const categoryId = readTrimmedField(form, "categoryId");
  const destinationDivisionId = readTrimmedField(form, "destinationDivisionId");
  const projectRaw = readTrimmedField(form, "projectId");
  const projectId = projectRaw.length > 0 ? projectRaw : null;

  const candidates: Array<ApiFieldError | null> = [
    validateTextField(
      "title",
      title,
      3,
      200,
      "Title is Required",
      "Title must be 3 to 200 characters",
    ),
    validateTextField(
      "description",
      description,
      1,
      10_000,
      "Description is Required",
      "Description must be at most 10000 characters",
    ),
    validateRequiredUuid("categoryId", categoryId, "Category is Required", "Category is invalid"),
    validateRequiredUuid(
      "destinationDivisionId",
      destinationDivisionId,
      "Destination Division is Required",
      "Destination Division is invalid",
    ),
    projectId !== null && !UUID_REGEX.test(projectId)
      ? { field: "projectId", message: "Project is invalid" }
      : null,
  ];

  const fields = candidates.filter((item): item is ApiFieldError => item !== null);
  if (fields.length > 0) {
    throw validationError("Periksa kembali field yang wajib diisi.", fields);
  }

  const attachments = form
    .getAll("attachments")
    .filter((item): item is File => item instanceof File && item.size > 0);

  return {
    title,
    description,
    categoryId,
    destinationDivisionId,
    projectId,
    attachments,
  };
}

export function createTicketsRoutes(
  creator: CreateTicketService = ticketCreatorService,
  resolveSession: SessionResolver = resolveActorFromSession,
  lister: TicketListService = ticketListService,
) {
  return new Elysia({ name: "tickets-routes", prefix: "/api/v1/tickets" })
    .get(
      "/",
      async ({ request, query }) => {
        const actor = await authorizeRequest(request, "ticket", "read", resolveSession);
        assertAllowedTicketQueryKeys(request);
        const validated = parseTicketsListQuery(query as Record<string, unknown>);
        return lister.listTickets(actor, {
          ...validated,
          pageSize: TICKET_LIST_PAGE_SIZE,
        });
      },
      { query: TicketsListWireQuerySchema },
    )
    .post("/", async ({ request, set }) => {
      const actor = await authorizeRequest(request, "ticket", "create", resolveSession);
      if (actor.roleName === "Admin") {
        throw forbiddenError("Admin tidak diizinkan membuat tiket.");
      }
      const form = await request.formData();
      const input = parseCreateTicketForm(form);
      const meta = extractRequestMeta(request, createRequestId());
      const created = await creator.createTicket(actor, input, meta);
      set.status = 201;
      return { data: created };
    });
}

export const ticketsRoutes = createTicketsRoutes();
