import { describe, expect, it } from "bun:test";
import {
  ERROR_CODES,
  type TicketDto,
  type TicketPriority,
  type TicketStatus,
} from "@fasticket/shared";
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
const CAT_EMAIL_ID = "33333333-3333-4333-8333-333333333331";
const CAT_PROJECT_ID = "33333333-3333-4333-8333-333333333332";
const DIV_INFRA_ID = "44444444-4444-4444-8444-444444444441";
const DIV_HR_ID = "44444444-4444-4444-8444-444444444442";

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
      name: opts.categoryId === CAT_EMAIL_ID ? "New Email Creation" : "Project Issue",
    },
    project: null,
    destinationDivision: {
      id: opts.divisionId,
      name: opts.divisionId === DIV_INFRA_ID ? "Infrastructure" : "HR",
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

function createFilterHarness() {
  const ticketsData: TicketDto[] = [
    makeTicket({
      seq: 1,
      title: "Email PPU Baru",
      description: "Buat email karyawan baru",
      status: "Open",
      priority: "Low",
      categoryId: CAT_EMAIL_ID,
      divisionId: DIV_INFRA_ID,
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
      categoryId: CAT_PROJECT_ID,
      divisionId: DIV_INFRA_ID,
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
      categoryId: CAT_PROJECT_ID,
      divisionId: DIV_HR_ID,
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
      categoryId: CAT_EMAIL_ID,
      divisionId: DIV_HR_ID,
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
      return {
        items: filtered.slice(start, start + query.pageSize),
        total: filtered.length,
      };
    },
  };

  const userActor: Actor = {
    userId: USER_ID,
    roleId: "r-user",
    roleName: "User",
    divisionId: DIV_HR_ID,
    permissions: new Set(["ticket.read"]),
  };

  const lister = createTicketListService(repository);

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
        lister,
      ),
    );

  return { testApp };
}

describe("US-10 Ticket Filter and Sort API", () => {
  it("filters by status=Open and orders newest first (AC-10.01, AC-10.02, AC-10.04, AC-10.05)", async () => {
    const { testApp } = createFilterHarness();
    const res = await testApp.handle(
      new Request("http://localhost/api/v1/tickets?status=Open&sort=createdAt&order=desc", {
        headers: { cookie: "ft_session=user-token" },
      }),
    );
    expect(res.status).toBe(200);
    const body = (await res.json()) as { data: TicketDto[]; meta: { total: number } };
    expect(body.meta.total).toBe(2);
    expect(body.data.map((t) => t.code)).toEqual(["TKT-20260205-0002", "TKT-20260205-0001"]);
  });

  it("filters by search q across title, description, and code combined with categoryId (AC-10.01, AC-10.05)", async () => {
    const { testApp } = createFilterHarness();
    const res = await testApp.handle(
      new Request(
        `http://localhost/api/v1/tickets?q=crash&categoryId=${CAT_PROJECT_ID}&priority=Urgent`,
        {
          headers: { cookie: "ft_session=user-token" },
        },
      ),
    );
    expect(res.status).toBe(200);
    const body = (await res.json()) as { data: TicketDto[]; meta: { total: number } };
    expect(body.meta.total).toBe(1);
    expect(body.data[0]?.code).toBe("TKT-20260205-0002");
  });

  it("sorts by priority rank, status lifecycle order, and updatedAt (AC-10.03, AC-10.04)", async () => {
    const { testApp } = createFilterHarness();

    const byPriority = await testApp.handle(
      new Request("http://localhost/api/v1/tickets?sort=priority&order=desc", {
        headers: { cookie: "ft_session=user-token" },
      }),
    );
    expect(byPriority.status).toBe(200);
    const pBody = (await byPriority.json()) as { data: TicketDto[] };
    expect(pBody.data.map((t) => t.priority)).toEqual(["Urgent", "High", "Low"]);

    const byStatus = await testApp.handle(
      new Request("http://localhost/api/v1/tickets?sort=status&order=asc", {
        headers: { cookie: "ft_session=user-token" },
      }),
    );
    expect(byStatus.status).toBe(200);
    const sBody = (await byStatus.json()) as { data: TicketDto[] };
    expect(sBody.data.map((t) => t.status)).toEqual(["Open", "Open", "In Progress"]);

    const byUpdated = await testApp.handle(
      new Request("http://localhost/api/v1/tickets?sort=updatedAt&order=asc", {
        headers: { cookie: "ft_session=user-token" },
      }),
    );
    expect(byUpdated.status).toBe(200);
    const uBody = (await byUpdated.json()) as { data: TicketDto[] };
    expect(uBody.data.map((t) => t.code)).toEqual([
      "TKT-20260205-0002",
      "TKT-20260205-0001",
      "TKT-20260205-0003",
    ]);
  });

  it("narrows by divisionId without ever widening row scope (AC-10.05)", async () => {
    const { testApp } = createFilterHarness();
    const res = await testApp.handle(
      new Request(`http://localhost/api/v1/tickets?divisionId=${DIV_HR_ID}`, {
        headers: { cookie: "ft_session=user-token" },
      }),
    );
    expect(res.status).toBe(200);
    const body = (await res.json()) as { data: TicketDto[]; meta: { total: number } };
    expect(body.meta.total).toBe(1);
    expect(body.data[0]?.code).toBe("TKT-20260205-0003");
  });

  it("rejects unknown query params and invalid status/sort values with VALIDATION_ERROR (AC-10.02, AC-10.03)", async () => {
    const { testApp } = createFilterHarness();

    const badParam = await testApp.handle(
      new Request("http://localhost/api/v1/tickets?unknownParam=1", {
        headers: { cookie: "ft_session=user-token" },
      }),
    );
    expect(badParam.status).toBe(422);
    expect(((await badParam.json()) as { error: { code: string } }).error.code).toBe(
      ERROR_CODES.VALIDATION_ERROR,
    );

    const badStatus = await testApp.handle(
      new Request("http://localhost/api/v1/tickets?status=InvalidStatus", {
        headers: { cookie: "ft_session=user-token" },
      }),
    );
    expect(badStatus.status).toBe(422);
    expect(((await badStatus.json()) as { error: { code: string } }).error.code).toBe(
      ERROR_CODES.VALIDATION_ERROR,
    );
  });
});
