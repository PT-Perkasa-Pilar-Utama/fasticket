import { describe, expect, it } from "bun:test";
import { ERROR_CODES, type TicketDto } from "@fasticket/shared";
import {
  createTicketQueryHarness,
  QUERY_CAT_PROJECT_ID,
  QUERY_DIV_HR_ID,
} from "./query-test-harness";

describe("US-10 Ticket Filter and Sort API", () => {
  it("filters by status=Open and orders newest first (AC-10.01, AC-10.02, AC-10.04, AC-10.05)", async () => {
    const { testApp } = createTicketQueryHarness();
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
    const { testApp } = createTicketQueryHarness();
    const res = await testApp.handle(
      new Request(
        `http://localhost/api/v1/tickets?q=crash&categoryId=${QUERY_CAT_PROJECT_ID}&priority=Urgent`,
        { headers: { cookie: "ft_session=user-token" } },
      ),
    );
    expect(res.status).toBe(200);
    const body = (await res.json()) as { data: TicketDto[]; meta: { total: number } };
    expect(body.meta.total).toBe(1);
    expect(body.data[0]?.code).toBe("TKT-20260205-0002");
  });

  it("sorts by priority rank, status lifecycle order, and updatedAt (AC-10.03, AC-10.04)", async () => {
    const { testApp } = createTicketQueryHarness();

    const byPriority = await testApp.handle(
      new Request("http://localhost/api/v1/tickets?sort=priority&order=desc", {
        headers: { cookie: "ft_session=user-token" },
      }),
    );
    expect(byPriority.status).toBe(200);
    expect(
      ((await byPriority.json()) as { data: TicketDto[] }).data.map((t) => t.priority),
    ).toEqual(["Urgent", "High", "Low"]);

    const byStatus = await testApp.handle(
      new Request("http://localhost/api/v1/tickets?sort=status&order=asc", {
        headers: { cookie: "ft_session=user-token" },
      }),
    );
    expect(byStatus.status).toBe(200);
    expect(((await byStatus.json()) as { data: TicketDto[] }).data.map((t) => t.status)).toEqual([
      "Open",
      "Open",
      "In Progress",
    ]);

    const byUpdated = await testApp.handle(
      new Request("http://localhost/api/v1/tickets?sort=updatedAt&order=asc", {
        headers: { cookie: "ft_session=user-token" },
      }),
    );
    expect(byUpdated.status).toBe(200);
    expect(((await byUpdated.json()) as { data: TicketDto[] }).data.map((t) => t.code)).toEqual([
      "TKT-20260205-0002",
      "TKT-20260205-0001",
      "TKT-20260205-0003",
    ]);
  });

  it("narrows by divisionId without ever widening row scope (AC-10.05)", async () => {
    const { testApp } = createTicketQueryHarness();
    const res = await testApp.handle(
      new Request(`http://localhost/api/v1/tickets?divisionId=${QUERY_DIV_HR_ID}`, {
        headers: { cookie: "ft_session=user-token" },
      }),
    );
    expect(res.status).toBe(200);
    const body = (await res.json()) as { data: TicketDto[]; meta: { total: number } };
    expect(body.meta.total).toBe(1);
    expect(body.data[0]?.code).toBe("TKT-20260205-0003");
  });

  it("rejects unknown query params and invalid status/sort values with VALIDATION_ERROR (AC-10.02, AC-10.03)", async () => {
    const { testApp } = createTicketQueryHarness();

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
