import { afterAll, beforeAll, describe, expect, it } from "bun:test";
import { ERROR_CODES } from "@fasticket/shared";
import { eq } from "drizzle-orm";
import { recordAudit } from "../../src/modules/audit/service";
import { localAttachmentStore } from "../../src/modules/tickets/attachment-store";
import {
  createTicketDetailService,
  drizzleTicketDetailRepository,
  ticketDetailService,
} from "../../src/modules/tickets/detail-service";
import type { Actor } from "../../src/shared/auth";
import { db } from "../../src/shared/db/client";
import { auditLogs, ticketAttachments, tickets } from "../../src/shared/db/schema";
import { DomainError } from "../../src/shared/errors";
import { createTicketPgFixtureTracker } from "./ticket-pg-fixtures";

const TEST_UA = "pg-ticket-detail-ack-integration";
const tracker = createTicketPgFixtureTracker();

interface DetailFixtures {
  ticketId: string;
  raceTicketId: string;
  rollbackTicketId: string;
  deletedTicketId: string;
  creatorActor: Actor;
  headInfraActor: Actor;
  outOfScopeUser: Actor;
}

let fx: DetailFixtures;

beforeAll(async () => {
  const tag = `${Date.now().toString(36)}_${Math.random().toString(36).slice(2, 6)}`;
  const divInfra = await tracker.insertDivision(`PgDetInfra_${tag}`);
  const divHr = await tracker.insertDivision(`PgDetHr_${tag}`);
  const roleId = await tracker.insertRole(`PgDetRole_${tag}`);
  const categoryId = await tracker.insertCategory(`PgDetCat_${tag}`);

  const perms = ["ticket.read", "ticket.update"];
  const creatorActor = await tracker.insertActor(`pgdet_cr_${tag}`, divHr, roleId, "User", perms);
  const headInfraActor = await tracker.insertActor(
    `pgdet_hd_${tag}`,
    divInfra,
    roleId,
    "Head of Division",
    perms,
  );
  const outOfScopeUser = await tracker.insertActor(`pgdet_os_${tag}`, divHr, roleId, "User", perms);

  const codeBase = `TKT-2097${String(Date.now()).slice(-4)}`;
  const baseTicket = {
    categoryId,
    destinationDivisionId: divInfra,
    createdById: creatorActor.userId,
  };
  fx = {
    ticketId: await tracker.insertTicket({
      ...baseTicket,
      code: `${codeBase}-0001`,
      title: `PG Detail Ticket ${tag}`,
    }),
    raceTicketId: await tracker.insertTicket({
      ...baseTicket,
      code: `${codeBase}-0002`,
      title: `PG Race Ack Ticket ${tag}`,
    }),
    rollbackTicketId: await tracker.insertTicket({
      ...baseTicket,
      code: `${codeBase}-0003`,
      title: `PG Rollback Ack Ticket ${tag}`,
    }),
    deletedTicketId: await tracker.insertTicket({
      ...baseTicket,
      code: `${codeBase}-0004`,
      title: `PG Deleted Ack Ticket ${tag}`,
      deletedAt: new Date(),
    }),
    creatorActor,
    headInfraActor,
    outOfScopeUser,
  };
});

afterAll(() => tracker.cleanup(TEST_UA));

describe("PostgreSQL integration: ticket detail and acknowledge (BE-S1-11)", () => {
  it("returns scoped detail for creator and 404 NOT_FOUND for out-of-scope or soft-deleted ticket (AC-11.01, AC-11.02, AC-11.03)", async () => {
    const detail = await ticketDetailService.getTicketDetail(fx.creatorActor, fx.ticketId);
    expect(detail.id).toBe(fx.ticketId);
    expect(detail.status).toBe("Open");
    expect(detail.attachments).toEqual([]);

    await expect(
      ticketDetailService.getTicketDetail(fx.outOfScopeUser, fx.ticketId),
    ).rejects.toMatchObject({ code: ERROR_CODES.NOT_FOUND, status: 404 });

    const meta = { requestId: "pg-ack-del", ipAddress: "127.0.0.1", userAgent: TEST_UA };
    await expect(
      ticketDetailService.acknowledgeTicket(fx.headInfraActor, fx.deletedTicketId, meta),
    ).rejects.toMatchObject({ code: ERROR_CODES.NOT_FOUND, status: 404 });
  });

  it("acknowledges Open -> Acknowledged atomically with audit and stays idempotent (AC-11.04, AC-11.10)", async () => {
    const meta = { requestId: "pg-ack-1", ipAddress: "127.0.0.1", userAgent: TEST_UA };
    const acked = await ticketDetailService.acknowledgeTicket(fx.headInfraActor, fx.ticketId, meta);
    expect(acked.status).toBe("Acknowledged");
    expect(acked.acknowledgedAt).not.toBeNull();

    const again = await ticketDetailService.acknowledgeTicket(fx.headInfraActor, fx.ticketId, meta);
    expect(again.status).toBe("Acknowledged");

    const audits = await db
      .select({ action: auditLogs.action })
      .from(auditLogs)
      .where(eq(auditLogs.entityId, fx.ticketId));
    expect(audits.filter((a) => a.action === "ticket.status_changed")).toHaveLength(1);
  });

  it("commits exactly one transition, audit, and event under concurrent acknowledge calls and returns 409 CONFLICT to the loser (AC-11.04)", async () => {
    const emitted: Array<{ ticketId: string; from: string; to: string }> = [];
    const raceService = createTicketDetailService({
      repository: drizzleTicketDetailRepository,
      attachmentStore: localAttachmentStore,
      recordAudit,
      emitStatusChanged: async (payload) => {
        emitted.push(payload);
      },
      now: () => new Date(),
    });

    const results = await Promise.allSettled([
      raceService.acknowledgeTicket(fx.headInfraActor, fx.raceTicketId, {
        requestId: "pg-race-a",
        ipAddress: "127.0.0.1",
        userAgent: TEST_UA,
      }),
      raceService.acknowledgeTicket(fx.headInfraActor, fx.raceTicketId, {
        requestId: "pg-race-b",
        ipAddress: "127.0.0.2",
        userAgent: TEST_UA,
      }),
    ]);

    const fulfilled = results.filter((r) => r.status === "fulfilled");
    const rejected = results.filter((r) => r.status === "rejected");
    expect(fulfilled).toHaveLength(1);
    expect(rejected).toHaveLength(1);
    expect(fulfilled[0]?.value.status).toBe("Acknowledged");
    const reason = rejected[0]?.reason;
    expect(reason).toBeInstanceOf(DomainError);
    expect((reason as DomainError).code).toBe(ERROR_CODES.CONFLICT);
    expect((reason as DomainError).status).toBe(409);

    expect(emitted).toHaveLength(1);
    const audits = await db
      .select({ action: auditLogs.action })
      .from(auditLogs)
      .where(eq(auditLogs.entityId, fx.raceTicketId));
    expect(audits.filter((a) => a.action === "ticket.status_changed")).toHaveLength(1);
  });

  it("rolls back status change in PostgreSQL when audit insert fails inside the transaction (AC-11.04)", async () => {
    const emitted: Array<{ ticketId: string; from: string; to: string }> = [];
    const failingAuditService = createTicketDetailService({
      repository: drizzleTicketDetailRepository,
      attachmentStore: localAttachmentStore,
      recordAudit: async () => {
        throw new Error("Simulated audit insert failure");
      },
      emitStatusChanged: async (payload) => {
        emitted.push(payload);
      },
      now: () => new Date(),
    });

    const meta = { requestId: "pg-rb-1", ipAddress: "127.0.0.1", userAgent: TEST_UA };
    await expect(
      failingAuditService.acknowledgeTicket(fx.headInfraActor, fx.rollbackTicketId, meta),
    ).rejects.toThrow("Simulated audit insert failure");

    const [row] = await db
      .select({ status: tickets.status, acknowledgedAt: tickets.acknowledgedAt })
      .from(tickets)
      .where(eq(tickets.id, fx.rollbackTicketId));
    expect(row?.status).toBe("Open");
    expect(row?.acknowledgedAt).toBeNull();
    expect(emitted).toHaveLength(0);
  });

  it("returns safe attachment metadata on detail without leaking storageKey or sha256 (AC-11.02, AC-11.10)", async () => {
    const [inserted] = await db
      .insert(ticketAttachments)
      .values({
        ticketId: fx.ticketId,
        uploadedById: fx.creatorActor.userId,
        originalName: "bukti-error.png",
        mimeType: "image/png",
        sizeBytes: 2048,
        storageKey: `${fx.ticketId}/secret-storage-key.png`,
        sha256: "a".repeat(64),
      })
      .returning({ id: ticketAttachments.id });

    try {
      const detail = await ticketDetailService.getTicketDetail(fx.creatorActor, fx.ticketId);
      expect(detail.attachmentCount).toBe(1);
      expect(detail.attachments).toEqual([
        {
          id: inserted?.id ?? "",
          originalName: "bukti-error.png",
          mimeType: "image/png",
          sizeBytes: 2048,
        },
      ]);
      const keys = Object.keys(detail.attachments?.[0] ?? {}).sort();
      expect(keys).toEqual(["id", "mimeType", "originalName", "sizeBytes"]);
    } finally {
      if (inserted?.id) {
        await db.delete(ticketAttachments).where(eq(ticketAttachments.id, inserted.id));
      }
    }
  });
});
