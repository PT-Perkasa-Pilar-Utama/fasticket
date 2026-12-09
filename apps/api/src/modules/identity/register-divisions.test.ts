import { describe, expect, it } from "bun:test";
import { ERROR_CODES } from "@fasticket/shared";
import { Elysia } from "elysia";
import { buildErrorResponse } from "../../shared/error-handler";
import { createRequestId } from "../../shared/http";
import { createMemoryRateLimiter } from "../../shared/rate-limit";
import type { ActiveDivisionRef } from "../organization/service";
import { createRegistrationService } from "./register-service";
import { createIdentityRoutes } from "./routes";

interface StoredDivision {
  id: string;
  name: string;
  deletedAt: Date | null;
  createdAt: string;
  updatedAt: string;
}

function buildDivisionsHarness(rows: StoredDivision[]) {
  const service = createRegistrationService({
    registerUser: async () => {
      throw new Error("not used");
    },
    listActiveDivisionOptions: async () =>
      rows
        .filter((row) => row.deletedAt === null)
        .sort((a, b) => a.name.localeCompare(b.name))
        .map((row) => row as unknown as ActiveDivisionRef),
    rateLimiter: createMemoryRateLimiter(),
  });

  return new Elysia()
    .derive({ as: "global" }, ({ set }) => {
      const requestId = createRequestId();
      set.headers["x-request-id"] = requestId;
      return { requestId };
    })
    .onError({ as: "global" }, ({ code, error, set, requestId }) => {
      const mapped = buildErrorResponse(code, error, requestId ?? createRequestId());
      if (mapped.retryAfterSeconds !== undefined) {
        set.headers["retry-after"] = String(mapped.retryAfterSeconds);
      }
      set.status = mapped.status;
      return mapped.body;
    })
    .use(createIdentityRoutes(service));
}

describe("GET /api/v1/auth/divisions (US-06, AC-06.01)", () => {
  it("returns active divisions ordered by name with only id and name for anonymous callers, excluding archived divisions (AC-06.01)", async () => {
    const app = buildDivisionsHarness([
      {
        id: "11111111-1111-4111-8111-111111111111",
        name: "Infrastructure",
        deletedAt: null,
        createdAt: "2026-01-01T00:00:00.000Z",
        updatedAt: "2026-01-01T00:00:00.000Z",
      },
      {
        id: "22222222-2222-4222-8222-222222222222",
        name: "Archived Division",
        deletedAt: new Date("2026-01-02T00:00:00.000Z"),
        createdAt: "2026-01-01T00:00:00.000Z",
        updatedAt: "2026-01-02T00:00:00.000Z",
      },
      {
        id: "33333333-3333-4333-8333-333333333333",
        name: "Business Analyst",
        deletedAt: null,
        createdAt: "2026-01-01T00:00:00.000Z",
        updatedAt: "2026-01-01T00:00:00.000Z",
      },
    ]);

    const res = await app.handle(new Request("http://localhost/api/v1/auth/divisions"));
    expect(res.status).toBe(200);
    const body = (await res.json()) as { data: Array<Record<string, unknown>> };
    expect(body.data).toEqual([
      { id: "33333333-3333-4333-8333-333333333333", name: "Business Analyst" },
      { id: "11111111-1111-4111-8111-111111111111", name: "Infrastructure" },
    ]);
    for (const item of body.data) {
      expect(Object.keys(item).sort()).toEqual(["id", "name"]);
    }
  });

  it("enforces IP rate limit and returns 429 RATE_LIMITED with Retry-After header (AC-06.01)", async () => {
    const app = buildDivisionsHarness([]);

    for (let i = 0; i < 60; i += 1) {
      const ok = await app.handle(new Request("http://localhost/api/v1/auth/divisions"));
      expect(ok.status).toBe(200);
    }

    const blocked = await app.handle(new Request("http://localhost/api/v1/auth/divisions"));
    expect(blocked.status).toBe(429);
    expect(blocked.headers.get("retry-after")).toBeTruthy();
    const body = (await blocked.json()) as { error: { code: string } };
    expect(body.error.code).toBe(ERROR_CODES.RATE_LIMITED);
  });
});
