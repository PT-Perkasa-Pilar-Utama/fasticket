import type { TicketDto, TicketPriority, TicketStatus } from "@fasticket/shared";
import { Elysia } from "elysia";
import type { Actor } from "../../shared/auth";
import { buildErrorResponse } from "../../shared/error-handler";
import { createRequestId } from "../../shared/http";
import { ticketCreatorService } from "./create-service";
import { createTicketListService, type TicketListRepository } from "./list-service";
import { compareTickets, isTicketVisibleToActor, matchesTicketFilters } from "./query";
import { createTicketsRoutes } from "./routes";

const USER_ID = "22222222-2222-4222-8222-222222222223";
const OTHER_USER_ID = "22222222-2222-4222-8222-222222222229";
export const QUERY_CAT_EMAIL_ID = "33333333-3333-4333-8333-333333333331";
export const QUERY_CAT_PROJECT_ID = "33333333-3333-4333-8333-333333333332";
export const QUERY_DIV_INFRA_ID = "44444444-4444-4444-8444-444444444441";
export const QUERY_DIV_HR_ID = "44444444-4444-4444-8444-444444444442";

function makeTicket(opts: {
  seq: number;
  title: string;
  description: string;
  status: TicketStatus;
  priority: TicketPriority;
  categoryId: string;
  divisionId: string;
  createdById: string;
  createdAt: string;
  updatedAt: string;
}): TicketDto {
  return {
    id: `77777777-7777-4777-8777-${String(opts.seq).padStart(12, "0")}`,
    code: `TKT-20260205-${String(opts.seq).padStart(4, "0")}`,
    title: opts.title,
    description: opts.description,
    status: opts.status,
    priority: opts.priority,
    category: {
      id: opts.categoryId,
      name: opts.categoryId === QUERY_CAT_EMAIL_ID ? "New Email Creation" : "Project Issue",
    },
    project: null,
    destinationDivision: {
      id: opts.divisionId,
      name: opts.divisionId === QUERY_DIV_INFRA_ID ? "Infrastructure" : "HR",
    },
    createdBy: { id: opts.createdById, name: "User", username: "user" },
    assignee: null,
    pending: null,
    attachmentCount: 0,
    commentCount: 0,
    acknowledgedAt: null,
    fixedAt: null,
    doneAt: null,
    createdAt: opts.createdAt,
    updatedAt: opts.updatedAt,
  };
}

export function createTicketQueryHarness() {
  const ticketsData: TicketDto[] = [
    makeTicket({
      seq: 1,
      title: "Email PPU Baru",
      description: "Buat email karyawan baru",
      status: "Open",
      priority: "Low",
      categoryId: QUERY_CAT_EMAIL_ID,
      divisionId: QUERY_DIV_INFRA_ID,
      createdById: USER_ID,
      createdAt: "2026-02-05T01:00:00.000Z",
      updatedAt: "2026-02-05T05:00:00.000Z",
    }),
    makeTicket({
      seq: 2,
      title: "Deployment Error",
      description: "Server crash di production",
      status: "Open",
      priority: "Urgent",
      categoryId: QUERY_CAT_PROJECT_ID,
      divisionId: QUERY_DIV_INFRA_ID,
      createdById: USER_ID,
      createdAt: "2026-02-05T03:00:00.000Z",
      updatedAt: "2026-02-05T04:00:00.000Z",
    }),
    makeTicket({
      seq: 3,
      title: "Akses VPN",
      description: "Butuh akses VPN",
      status: "In Progress",
      priority: "High",
      categoryId: QUERY_CAT_PROJECT_ID,
      divisionId: QUERY_DIV_HR_ID,
      createdById: USER_ID,
      createdAt: "2026-02-05T02:00:00.000Z",
      updatedAt: "2026-02-05T06:00:00.000Z",
    }),
    makeTicket({
      seq: 4,
      title: "Out of Scope Open Ticket",
      description: "Milik user lain di HR",
      status: "Open",
      priority: "Urgent",
      categoryId: QUERY_CAT_EMAIL_ID,
      divisionId: QUERY_DIV_HR_ID,
      createdById: OTHER_USER_ID,
      createdAt: "2026-02-05T07:00:00.000Z",
      updatedAt: "2026-02-05T07:00:00.000Z",
    }),
  ];

  const repository: TicketListRepository = {
    async listScopedTickets(actor, query) {
      const filtered = ticketsData
        .filter((ticket) =>
          isTicketVisibleToActor(actor, {
            createdById: ticket.createdBy.id,
            assigneeId: ticket.assignee?.id ?? null,
            destinationDivisionId: ticket.destinationDivision.id,
          }),
        )
        .filter((ticket) => matchesTicketFilters(ticket, query))
        .sort((a, b) => compareTickets(a, b, query.sort, query.order));

      const start = (query.page - 1) * query.pageSize;
      return { items: filtered.slice(start, start + query.pageSize), total: filtered.length };
    },
  };

  const userActor: Actor = {
    userId: USER_ID,
    roleId: "r-user",
    roleName: "User",
    divisionId: QUERY_DIV_HR_ID,
    permissions: new Set(["ticket.read"]),
  };

  const testApp = new Elysia()
    .derive({ as: "global" }, ({ set }) => {
      const requestId = createRequestId();
      set.headers["x-request-id"] = requestId;
      return { requestId };
    })
    .onError({ as: "global" }, ({ code, error, set, requestId }) => {
      const mapped = buildErrorResponse(code, error, requestId ?? createRequestId());
      set.status = mapped.status;
      return mapped.body;
    })
    .use(
      createTicketsRoutes(
        ticketCreatorService,
        async (token) => (token === "user-token" ? userActor : null),
        createTicketListService(repository),
      ),
    );

  return { testApp };
}
