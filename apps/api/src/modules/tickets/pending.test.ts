import { describe, expect, it } from "bun:test";
import { ERROR_CODES, type TicketDto } from "@fasticket/shared";
import { SESSION_COOKIE_NAME } from "../../shared/http";
import {
  createPendingHarness,
  MISSING_TICKET_ID,
  PENDING_ORIGIN,
  PENDING_TICKET_ID,
  pendingJsonHeaders,
} from "./pending-test-harness";

const VALID_PENDING_BODY = JSON.stringify({
  estimate: 2,
  range: "Days",
  reason: "Mempelajari dan menunggu konfirmasi abc",
});

describe("US-21 Ticket Pending and Resume API", () => {
  it("transitions In Progress -> Pending, stores estimate/range/reason, notifies creator, and audits (AC-21.01, AC-21.02, AC-21.03)", async () => {
    const { app, notifications, audits } = createPendingHarness("In Progress");
    const res = await app.handle(
      new Request(`http://localhost/api/v1/tickets/${PENDING_TICKET_ID}/pending`, {
        method: "POST",
        headers: pendingJsonHeaders("agent"),
        body: VALID_PENDING_BODY,
      }),
    );
    expect(res.status).toBe(200);
    const body = (await res.json()) as { data: TicketDto };
    expect(body.data.status).toBe("Pending");
    expect(body.data.pending?.estimate).toBe(2);
    expect(body.data.pending?.range).toBe("Days");
    expect(notifications).toHaveLength(1);
    expect(notifications[0]?.type).toBe("ticket_pending");
    expect(audits).toHaveLength(1);
  });

  it("resumes Pending -> In Progress while preserving pending history and auditing (AC-21.04)", async () => {
    const { app, audits } = createPendingHarness("Pending", {
      pending: {
        estimate: 2,
        range: "Days",
        reason: "Mempelajari dan menunggu konfirmasi abc",
        pendingAt: "2026-02-05T02:00:00.000Z",
      },
    });
    const res = await app.handle(
      new Request(`http://localhost/api/v1/tickets/${PENDING_TICKET_ID}/resume`, {
        method: "POST",
        headers: { cookie: `${SESSION_COOKIE_NAME}=agent`, origin: PENDING_ORIGIN },
      }),
    );
    expect(res.status).toBe(200);
    const body = (await res.json()) as { data: TicketDto };
    expect(body.data.status).toBe("In Progress");
    expect(body.data.pending?.reason).toBe("Mempelajari dan menunggu konfirmasi abc");
    expect(audits).toHaveLength(1);
  });

  it("rejects pending from non-In-Progress status with 422 INVALID_TRANSITION (AC-21.01)", async () => {
    const { app } = createPendingHarness("Open");
    const res = await app.handle(
      new Request(`http://localhost/api/v1/tickets/${PENDING_TICKET_ID}/pending`, {
        method: "POST",
        headers: pendingJsonHeaders("agent"),
        body: VALID_PENDING_BODY,
      }),
    );
    expect(res.status).toBe(422);
    expect(((await res.json()) as { error: { code: string } }).error.code).toBe(
      ERROR_CODES.INVALID_TRANSITION,
    );
  });

  it("returns 403 FORBIDDEN when the ticket creator attempts to mark pending (AC-21.01)", async () => {
    const { app } = createPendingHarness("In Progress");
    const res = await app.handle(
      new Request(`http://localhost/api/v1/tickets/${PENDING_TICKET_ID}/pending`, {
        method: "POST",
        headers: pendingJsonHeaders("creator"),
        body: VALID_PENDING_BODY,
      }),
    );
    expect(res.status).toBe(403);
  });

  it("rejects whitespace-only and invalid pending payloads with 422 VALIDATION_ERROR and zero side effects (AC-21.02)", async () => {
    const { app, notifications, audits } = createPendingHarness("In Progress");
    const invalidPayloads: unknown[] = [
      { estimate: 1, range: "Hours", reason: "   " },
      { estimate: 1, range: "Hours", reason: "  ab " },
      { estimate: 0, range: "Hours", reason: "Menunggu info" },
      { estimate: 1, range: "Months", reason: "Menunggu info" },
      { estimate: 1, range: "Hours", reason: "x".repeat(1001) },
    ];
    for (const payload of invalidPayloads) {
      const res = await app.handle(
        new Request(`http://localhost/api/v1/tickets/${PENDING_TICKET_ID}/pending`, {
          method: "POST",
          headers: pendingJsonHeaders("agent"),
          body: JSON.stringify(payload),
        }),
      );
      expect(res.status).toBe(422);
      expect(((await res.json()) as { error: { code: string } }).error.code).toBe(
        ERROR_CODES.VALIDATION_ERROR,
      );
    }
    expect(notifications).toHaveLength(0);
    expect(audits).toHaveLength(0);
  });

  it("returns 404 NOT_FOUND for missing or out-of-scope ticket on pending (AC-21.01)", async () => {
    const { app } = createPendingHarness("In Progress");
    const missing = await app.handle(
      new Request(`http://localhost/api/v1/tickets/${MISSING_TICKET_ID}/pending`, {
        method: "POST",
        headers: pendingJsonHeaders("agent"),
        body: VALID_PENDING_BODY,
      }),
    );
    expect(missing.status).toBe(404);
    expect(((await missing.json()) as { error: { code: string } }).error.code).toBe(
      ERROR_CODES.NOT_FOUND,
    );

    const outOfScope = await app.handle(
      new Request(`http://localhost/api/v1/tickets/${PENDING_TICKET_ID}/pending`, {
        method: "POST",
        headers: pendingJsonHeaders("other-agent"),
        body: VALID_PENDING_BODY,
      }),
    );
    expect(outOfScope.status).toBe(404);
  });

  it("returns 404 NOT_FOUND for missing or out-of-scope ticket on resume (AC-21.04)", async () => {
    const { app } = createPendingHarness("Pending");
    const missing = await app.handle(
      new Request(`http://localhost/api/v1/tickets/${MISSING_TICKET_ID}/resume`, {
        method: "POST",
        headers: { cookie: `${SESSION_COOKIE_NAME}=agent`, origin: PENDING_ORIGIN },
      }),
    );
    expect(missing.status).toBe(404);

    const outOfScope = await app.handle(
      new Request(`http://localhost/api/v1/tickets/${PENDING_TICKET_ID}/resume`, {
        method: "POST",
        headers: { cookie: `${SESSION_COOKIE_NAME}=other-agent`, origin: PENDING_ORIGIN },
      }),
    );
    expect(outOfScope.status).toBe(404);
  });

  it("returns 409 CONFLICT on concurrent status change during pending with zero side effects (AC-21.02)", async () => {
    const { app, notifications, audits } = createPendingHarness("In Progress", {
      simulateConflict: true,
    });
    const res = await app.handle(
      new Request(`http://localhost/api/v1/tickets/${PENDING_TICKET_ID}/pending`, {
        method: "POST",
        headers: pendingJsonHeaders("agent"),
        body: VALID_PENDING_BODY,
      }),
    );
    expect(res.status).toBe(409);
    expect(((await res.json()) as { error: { code: string } }).error.code).toBe(
      ERROR_CODES.CONFLICT,
    );
    expect(notifications).toHaveLength(0);
    expect(audits).toHaveLength(0);
  });

  it("returns 409 CONFLICT on concurrent status change during resume with zero side effects (AC-21.04)", async () => {
    const { app, audits } = createPendingHarness("Pending", { simulateConflict: true });
    const res = await app.handle(
      new Request(`http://localhost/api/v1/tickets/${PENDING_TICKET_ID}/resume`, {
        method: "POST",
        headers: { cookie: `${SESSION_COOKIE_NAME}=agent`, origin: PENDING_ORIGIN },
      }),
    );
    expect(res.status).toBe(409);
    expect(((await res.json()) as { error: { code: string } }).error.code).toBe(
      ERROR_CODES.CONFLICT,
    );
    expect(audits).toHaveLength(0);
  });
});
