import { describe, expect, it } from "bun:test";
import type { TicketDto } from "@fasticket/shared";
import { Elysia } from "elysia";
import type { Actor } from "../../shared/auth";
import { buildErrorResponse } from "../../shared/error-handler";
import { createRequestId } from "../../shared/http";
import { ticketCreatorService } from "./create-service";
import { createTicketListService, type TicketListRepository } from "./list-service";
import { isTicketVisibleToActor } from "./query";
import { createTicketsRoutes } from "./routes";

const ADMIN_ID = "11111111-1111-4111-8111-111111111111";
const HEAD_INFRA_ID = "22222222-2222-4222-8222-222222222221";
const AGENT_INFRA_ID = "22222222-2222-4222-8222-222222222222";
const USER_HR_ID = "22222222-2222-4222-8222-222222222223";
const USER_EMPTY_ID = "22222222-2222-4222-8222-222222222224";

const DIV_INFRA_ID = "44444444-4444-4444-8444-444444444441";
const DIV_HR_ID = "44444444-4444-4444-8444-444444444442";
const CAT_ID = "33333333-3333-4333-8333-333333333331";

function makeTicket(
  index: number,
  overrides: {
    createdById: string;
    assigneeId?: string | null;
    destinationDivisionId: string;
  },
): TicketDto {
  const num = String(index).padStart(4, "0");
  return {
    id: `77777777-7777-4777-8777-${String(index).padStart(12, "0")}`,
    code: `TKT-20260205-${num}`,
    title: `Ticket ${index}`,
    description: `Description ${index}`,
    status: "Open",
    priority: "Medium",
    category: { id: CAT_ID, name: "New Email Creation" },
    project: null,
    destinationDivision: {
      id: overrides.destinationDivisionId,
      name: overrides.destinationDivisionId === DIV_INFRA_ID ? "Infrastructure" : "HR",
    },
    createdBy: { id: overrides.createdById, name: "Creator", username: "creator" },
    assignee: overrides.assigneeId
      ? { id: overrides.assigneeId, name: "Agent", username: "agent" }
      : null,
    pending: null,
    attachmentCount: 0,
    commentCount: 0,
    acknowledgedAt: null,
    fixedAt: null,
    doneAt: null,
    createdAt: `2026-02-05T0${Math.min(9, Math.floor(index / 2))}:00:00.000Z`,
    updatedAt: `2026-02-05T0${Math.min(9, Math.floor(index / 2))}:00:00.000Z`,
  };
}

function createListHarness() {
  const seedTickets: TicketDto[] = [
    // 1-4: Created by User HR -> Infrastructure (ticket 1 assigned to Agent Infra)
    makeTicket(1, {
      createdById: USER_HR_ID,
      assigneeId: AGENT_INFRA_ID,
      destinationDivisionId: DIV_INFRA_ID,
    }),
    makeTicket(2, { createdById: USER_HR_ID, destinationDivisionId: DIV_INFRA_ID }),
    makeTicket(3, { createdById: USER_HR_ID, destinationDivisionId: DIV_INFRA_ID }),
    makeTicket(4, { createdById: USER_HR_ID, destinationDivisionId: DIV_INFRA_ID }),
    // 5: Created by Agent Infra -> HR
    makeTicket(5, { createdById: AGENT_INFRA_ID, destinationDivisionId: DIV_HR_ID }),
    // 6: Created by Head Infra -> HR
    makeTicket(6, { createdById: HEAD_INFRA_ID, destinationDivisionId: DIV_HR_ID }),
    // 7-10: Created by Admin -> HR (not visible to User HR, Agent Infra, or Head Infra)
    makeTicket(7, { createdById: ADMIN_ID, destinationDivisionId: DIV_HR_ID }),
    makeTicket(8, { createdById: ADMIN_ID, destinationDivisionId: DIV_HR_ID }),
    makeTicket(9, { createdById: ADMIN_ID, destinationDivisionId: DIV_HR_ID }),
    makeTicket(10, { createdById: ADMIN_ID, destinationDivisionId: DIV_HR_ID }),
  ];

  const repository: TicketListRepository = {
    async listScopedTickets(actor, query) {
      const visible = seedTickets.filter((ticket) =>
        isTicketVisibleToActor(actor, {
          createdById: ticket.createdBy.id,
          assigneeId: ticket.assignee?.id ?? null,
          destinationDivisionId: ticket.destinationDivision.id,
        }),
      );
      const start = (query.page - 1) * query.pageSize;
      return {
        items: visible.slice(start, start + query.pageSize),
        total: visible.length,
      };
    },
  };

  const actors = new Map<string, Actor>([
    [
      "admin-token",
      {
        userId: ADMIN_ID,
        roleId: "r-admin",
        roleName: "Admin",
        divisionId: DIV_HR_ID,
        permissions: new Set(["ticket.read"]),
      },
    ],
    [
      "head-token",
      {
        userId: HEAD_INFRA_ID,
        roleId: "r-head",
        roleName: "Head of Division",
        divisionId: DIV_INFRA_ID,
        permissions: new Set(["ticket.read"]),
      },
    ],
    [
      "agent-token",
      {
        userId: AGENT_INFRA_ID,
        roleId: "r-agent",
        roleName: "Agent",
        divisionId: DIV_INFRA_ID,
        permissions: new Set(["ticket.read"]),
      },
    ],
    [
      "user-token",
      {
        userId: USER_HR_ID,
        roleId: "r-user",
        roleName: "User",
        divisionId: DIV_HR_ID,
        permissions: new Set(["ticket.read"]),
      },
    ],
    [
      "empty-user-token",
      {
        userId: USER_EMPTY_ID,
        roleId: "r-user",
        roleName: "User",
        divisionId: DIV_HR_ID,
        permissions: new Set(["ticket.read"]),
      },
    ],
  ]);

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
      createTicketsRoutes(ticketCreatorService, async (token) => actors.get(token) ?? null, lister),
    );

  return { testApp };
}

describe("US-09 Ticket List and Row Scope API", () => {
  it("scopes Agent to assigned tickets and own created tickets (AC-09.01, AC-09.02)", async () => {
    const { testApp } = createListHarness();
    const res = await testApp.handle(
      new Request("http://localhost/api/v1/tickets", {
        headers: { cookie: "ft_session=agent-token" },
      }),
    );
    expect(res.status).toBe(200);
    const body = (await res.json()) as { data: TicketDto[]; meta: { total: number } };
    expect(body.meta.total).toBe(2);
    expect(body.data.map((t) => t.code)).toEqual(["TKT-20260205-0001", "TKT-20260205-0005"]);
  });

  it("scopes User to only tickets created by that user (AC-09.03)", async () => {
    const { testApp } = createListHarness();
    const res = await testApp.handle(
      new Request("http://localhost/api/v1/tickets", {
        headers: { cookie: "ft_session=user-token" },
      }),
    );
    expect(res.status).toBe(200);
    const body = (await res.json()) as { data: TicketDto[]; meta: { total: number } };
    expect(body.meta.total).toBe(4);
    expect(body.data.every((t) => t.createdBy.id === USER_HR_ID)).toBe(true);
  });

  it("allows Admin to see all tickets across divisions with 6-row pagination (AC-09.04, AC-09.05)", async () => {
    const { testApp } = createListHarness();
    const page1 = await testApp.handle(
      new Request("http://localhost/api/v1/tickets?page=1", {
        headers: { cookie: "ft_session=admin-token" },
      }),
    );
    expect(page1.status).toBe(200);
    const body1 = (await page1.json()) as {
      data: TicketDto[];
      meta: { page: number; pageSize: number; total: number; totalPages: number };
    };
    expect(body1.data).toHaveLength(6);
    expect(body1.meta).toEqual({ page: 1, pageSize: 6, total: 10, totalPages: 2 });

    const page2 = await testApp.handle(
      new Request("http://localhost/api/v1/tickets?page=2", {
        headers: { cookie: "ft_session=admin-token" },
      }),
    );
    expect(page2.status).toBe(200);
    const body2 = (await page2.json()) as {
      data: TicketDto[];
      meta: { page: number; pageSize: number; total: number; totalPages: number };
    };
    expect(body2.data).toHaveLength(4);
    expect(body2.meta.page).toBe(2);
    expect(body2.data[0]?.code).toBe("TKT-20260205-0007");
  });

  it("returns empty array and zero total when no tickets are in scope (AC-09.06)", async () => {
    const { testApp } = createListHarness();
    const res = await testApp.handle(
      new Request("http://localhost/api/v1/tickets", {
        headers: { cookie: "ft_session=empty-user-token" },
      }),
    );
    expect(res.status).toBe(200);
    const body = (await res.json()) as {
      data: TicketDto[];
      meta: { total: number; totalPages: number };
    };
    expect(body.data).toEqual([]);
    expect(body.meta.total).toBe(0);
    expect(body.meta.totalPages).toBe(0);
  });

  it("scopes Head of Division to destination division tickets plus own created tickets (AC-09.07)", async () => {
    const { testApp } = createListHarness();
    const res = await testApp.handle(
      new Request("http://localhost/api/v1/tickets", {
        headers: { cookie: "ft_session=head-token" },
      }),
    );
    expect(res.status).toBe(200);
    const body = (await res.json()) as { data: TicketDto[]; meta: { total: number } };
    expect(body.meta.total).toBe(5);
    expect(body.data.map((t) => t.code)).toEqual([
      "TKT-20260205-0001",
      "TKT-20260205-0002",
      "TKT-20260205-0003",
      "TKT-20260205-0004",
      "TKT-20260205-0006",
    ]);
  });
});
