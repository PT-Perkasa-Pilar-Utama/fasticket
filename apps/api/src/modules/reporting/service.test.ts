import { describe, expect, it } from "bun:test";
import type { DashboardSummaryDto, TicketStatus } from "@fasticket/shared";
import { Elysia } from "elysia";
import type { Actor } from "../../shared/auth";
import { buildErrorResponse } from "../../shared/error-handler";
import { createRequestId, SESSION_COOKIE_NAME } from "../../shared/http";
import { createEmptyStatusCounts } from "../tickets/dashboard-service";
import { isTicketVisibleToActor } from "../tickets/query";
import { createReportingRoutes } from "./routes";
import { createReportingService } from "./service";

const DIV_INFRA_ID = "00000000-0000-4000-8000-000000000010";
const DIV_HR_ID = "00000000-0000-4000-8000-000000000011";
const CAT_EMAIL_ID = "00000000-0000-4000-8000-000000000020";
const PROJ_X_ID = "00000000-0000-4000-8000-000000000030";

const ADMIN_ID = "00000000-0000-4000-8000-000000000101";
const HEAD_INFRA_ID = "00000000-0000-4000-8000-000000000102";
const AGENT_ID = "00000000-0000-4000-8000-000000000103";
const USER_HR_ID = "00000000-0000-4000-8000-000000000104";

const ACTORS: Record<string, Actor> = {
  admin: {
    userId: ADMIN_ID,
    roleId: "00000000-0000-4000-8000-000000000001",
    roleName: "Admin",
    divisionId: DIV_INFRA_ID,
    permissions: new Set(["ticket.view"]),
  },
  head: {
    userId: HEAD_INFRA_ID,
    roleId: "00000000-0000-4000-8000-000000000002",
    roleName: "Head of Division",
    divisionId: DIV_INFRA_ID,
    permissions: new Set(["ticket.view"]),
  },
  agent: {
    userId: AGENT_ID,
    roleId: "00000000-0000-4000-8000-000000000003",
    roleName: "Agent",
    divisionId: DIV_INFRA_ID,
    permissions: new Set(["ticket.view"]),
  },
  user: {
    userId: USER_HR_ID,
    roleId: "00000000-0000-4000-8000-000000000004",
    roleName: "User",
    divisionId: DIV_HR_ID,
    permissions: new Set(["ticket.view"]),
  },
};

interface MockTicket {
  id: string;
  code: string;
  title: string;
  description: string;
  status: TicketStatus;
  destinationDivisionId: string;
  destinationDivisionName: string;
  createdById: string;
  assigneeId: string | null;
  project: { id: string; name: string } | null;
  createdAt: Date;
}

const MOCK_STATUSES: readonly TicketStatus[] = [
  "Open",
  "Acknowledged",
  "In Progress",
  "Pending",
  "Fixed",
  "Done",
];

function createMockTicket(idx: number): MockTicket {
  const num = idx + 1;
  const isInfra = num <= 8;
  return {
    id: `00000000-0000-4000-8000-0000000010${String(num).padStart(2, "0")}`,
    code: `TKT-20261208-${String(num).padStart(4, "0")}`,
    title: `Ticket ${num}`,
    description: `Detail description for ticket ${num}`,
    status: MOCK_STATUSES[idx % MOCK_STATUSES.length] ?? "Open",
    destinationDivisionId: isInfra ? DIV_INFRA_ID : DIV_HR_ID,
    destinationDivisionName: isInfra ? "Infrastructure" : "HR",
    createdById: num <= 3 ? USER_HR_ID : ADMIN_ID,
    assigneeId: num === 4 || num === 5 ? AGENT_ID : null,
    project: num % 2 === 0 ? { id: PROJ_X_ID, name: "Sistem X" } : null,
    createdAt: new Date(Date.UTC(2026, 11, 8, 1, num, 0)),
  };
}

function buildMockTickets(): MockTicket[] {
  return Array.from({ length: 12 }, (_, idx) => createMockTicket(idx));
}

function summarizeForActor(actor: Actor, allTickets: readonly MockTicket[]): DashboardSummaryDto {
  const scoped = allTickets
    .filter((ticket) => isTicketVisibleToActor(actor, ticket))
    .sort((a, b) => b.createdAt.getTime() - a.createdAt.getTime());

  const byStatus = createEmptyStatusCounts();
  const divisionMap = new Map<string, { id: string; name: string; count: number }>();

  for (const ticket of scoped) {
    byStatus[ticket.status] += 1;
    const existing = divisionMap.get(ticket.destinationDivisionId);
    if (existing) {
      existing.count += 1;
    } else {
      divisionMap.set(ticket.destinationDivisionId, {
        id: ticket.destinationDivisionId,
        name: ticket.destinationDivisionName,
        count: 1,
      });
    }
  }

  return {
    total: scoped.length,
    byStatus,
    byDivision: [...divisionMap.values()].map((entry) => ({
      division: { id: entry.id, name: entry.name },
      count: entry.count,
    })),
    recentTickets: scoped.slice(0, 10).map((ticket) => ({
      id: ticket.id,
      code: ticket.code,
      title: ticket.title,
      description: ticket.description,
      status: ticket.status,
      category: { id: CAT_EMAIL_ID, name: "New Email Creation" },
      project: ticket.project,
      createdAt: ticket.createdAt.toISOString(),
    })),
  };
}

function createTestHarness() {
  const mockTickets = buildMockTickets();
  const service = createReportingService({
    getDashboardSummary: async (actor) => summarizeForActor(actor, mockTickets),
  });

  const app = new Elysia()
    .onError({ as: "global" }, ({ code, error, set }) => {
      const mapped = buildErrorResponse(code, error, createRequestId());
      set.status = mapped.status;
      return mapped.body;
    })
    .use(
      createReportingRoutes({
        service,
        resolveSession: async (token) => ACTORS[token] ?? null,
      }),
    );

  return { app };
}

describe("US-15 Dashboard Reporting API", () => {
  it("returns total, byStatus, byDivision, and at most 10 newest recentTickets with detail fields (AC-15.01, AC-15.02, AC-15.03)", async () => {
    const { app } = createTestHarness();

    const res = await app.handle(
      new Request("http://localhost/api/v1/dashboard", {
        headers: { cookie: `${SESSION_COOKIE_NAME}=admin` },
      }),
    );
    expect(res.status).toBe(200);
    const body = (await res.json()) as { data: DashboardSummaryDto };

    expect(body.data.total).toBe(12);
    expect(body.data.byStatus).toEqual({
      Open: 2,
      Acknowledged: 2,
      "In Progress": 2,
      Pending: 2,
      Fixed: 2,
      Done: 2,
    });
    expect(body.data.byDivision).toEqual([
      { division: { id: DIV_HR_ID, name: "HR" }, count: 4 },
      { division: { id: DIV_INFRA_ID, name: "Infrastructure" }, count: 8 },
    ]);
    expect(body.data.recentTickets).toHaveLength(10);
    expect(body.data.recentTickets[0]).toMatchObject({
      code: "TKT-20261208-0012",
      title: "Ticket 12",
      description: "Detail description for ticket 12",
      status: "Done",
      project: { id: PROJ_X_ID, name: "Sistem X" },
    });
  });

  it("enforces role-based row scope on dashboard counts and recentTickets (AC-15.04)", async () => {
    const { app } = createTestHarness();

    const [headRes, agentRes, userRes] = await Promise.all([
      app.handle(
        new Request("http://localhost/api/v1/dashboard", {
          headers: { cookie: `${SESSION_COOKIE_NAME}=head` },
        }),
      ),
      app.handle(
        new Request("http://localhost/api/v1/dashboard", {
          headers: { cookie: `${SESSION_COOKIE_NAME}=agent` },
        }),
      ),
      app.handle(
        new Request("http://localhost/api/v1/dashboard", {
          headers: { cookie: `${SESSION_COOKIE_NAME}=user` },
        }),
      ),
    ]);

    const headBody = (await headRes.json()) as { data: DashboardSummaryDto };
    const agentBody = (await agentRes.json()) as { data: DashboardSummaryDto };
    const userBody = (await userRes.json()) as { data: DashboardSummaryDto };

    expect(headBody.data.total).toBe(8);
    expect(agentBody.data.total).toBe(2);
    expect(userBody.data.total).toBe(3);
    expect(userBody.data.recentTickets.map((item) => item.code)).toEqual([
      "TKT-20261208-0003",
      "TKT-20261208-0002",
      "TKT-20261208-0001",
    ]);
  });

  it("rejects unauthenticated requests with 401 UNAUTHENTICATED", async () => {
    const { app } = createTestHarness();

    const res = await app.handle(new Request("http://localhost/api/v1/dashboard"));
    expect(res.status).toBe(401);
    expect(((await res.json()) as { error: { code: string } }).error.code).toBe("UNAUTHENTICATED");
  });
});
