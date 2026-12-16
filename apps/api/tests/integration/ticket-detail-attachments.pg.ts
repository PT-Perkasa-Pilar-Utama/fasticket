import { afterAll, beforeAll, describe, expect, it } from "bun:test";
import { eq, inArray } from "drizzle-orm";
import { ticketDetailService } from "../../src/modules/tickets/detail-service";
import type { Actor } from "../../src/shared/auth";
import { db } from "../../src/shared/db/client";
import { ticketAttachments } from "../../src/shared/db/schema";
import { createTicketPgFixtureTracker } from "./ticket-pg-fixtures";

const tracker = createTicketPgFixtureTracker();

interface AttachmentDetailFixtures {
  creatorTicketId: string;
  assignedTicketId: string;
  creatorActor: Actor;
  assignedAgentActor: Actor;
}

let fx: AttachmentDetailFixtures;

beforeAll(async () => {
  const tag = `${Date.now().toString(36)}_${Math.random().toString(36).slice(2, 6)}`;
  const divInfra = await tracker.insertDivision(`PgAttInfra_${tag}`);
  const divHr = await tracker.insertDivision(`PgAttHr_${tag}`);
  const roleId = await tracker.insertRole(`PgAttRole_${tag}`);
  const categoryId = await tracker.insertCategory(`PgAttCat_${tag}`);

  const creatorActor = await tracker.insertActor(`pgatt_cr_${tag}`, divHr, roleId, "User", [
    "ticket.read",
  ]);
  const assignedAgentActor = await tracker.insertActor(
    `pgatt_ag_${tag}`,
    divInfra,
    roleId,
    "Agent",
    ["ticket.read"],
  );

  const codeBase = `TKT-2096${String(Date.now()).slice(-4)}`;
  fx = {
    creatorTicketId: await tracker.insertTicket({
      categoryId,
      destinationDivisionId: divInfra,
      createdById: creatorActor.userId,
      code: `${codeBase}-0001`,
      title: `PG Creator Attachment Ticket ${tag}`,
    }),
    assignedTicketId: await tracker.insertTicket({
      categoryId,
      destinationDivisionId: divInfra,
      createdById: creatorActor.userId,
      assigneeId: assignedAgentActor.userId,
      status: "In Progress",
      code: `${codeBase}-0002`,
      title: `PG Assigned Agent Attachment Ticket ${tag}`,
    }),
    creatorActor,
    assignedAgentActor,
  };
});

afterAll(() => tracker.cleanup());

describe("PostgreSQL integration: ticket detail attachment metadata (BE-S1-11)", () => {
  it("returns safe attachment metadata ordered by createdAt ASC, id ASC for creator (AC-11.02)", async () => {
    const earlier = new Date("2026-02-05T03:00:00.000Z");
    const later = new Date("2026-02-05T03:05:00.000Z");
    const [tieIdLow, tieIdHigh] = [crypto.randomUUID(), crypto.randomUUID()].sort();
    const laterId = crypto.randomUUID();
    if (!tieIdLow || !tieIdHigh) throw new Error("Expected generated UUIDs");

    const inserted = await db
      .insert(ticketAttachments)
      .values([
        {
          id: laterId,
          ticketId: fx.creatorTicketId,
          uploadedById: fx.creatorActor.userId,
          originalName: "terbaru.png",
          mimeType: "image/png",
          sizeBytes: 3072,
          storageKey: `${fx.creatorTicketId}/secret-3.png`,
          sha256: "c".repeat(64),
          createdAt: later,
        },
        {
          id: tieIdHigh,
          ticketId: fx.creatorTicketId,
          uploadedById: fx.creatorActor.userId,
          originalName: "awal-b.png",
          mimeType: "image/png",
          sizeBytes: 2048,
          storageKey: `${fx.creatorTicketId}/secret-2.png`,
          sha256: "b".repeat(64),
          createdAt: earlier,
        },
        {
          id: tieIdLow,
          ticketId: fx.creatorTicketId,
          uploadedById: fx.creatorActor.userId,
          originalName: "awal-a.png",
          mimeType: "image/png",
          sizeBytes: 1024,
          storageKey: `${fx.creatorTicketId}/secret-1.png`,
          sha256: "a".repeat(64),
          createdAt: earlier,
        },
      ])
      .returning({ id: ticketAttachments.id });
    expect(inserted).toHaveLength(3);

    try {
      const detail = await ticketDetailService.getTicketDetail(fx.creatorActor, fx.creatorTicketId);
      expect(detail.attachmentCount).toBe(3);
      expect(detail.attachments).toEqual([
        { id: tieIdLow, originalName: "awal-a.png", mimeType: "image/png", sizeBytes: 1024 },
        { id: tieIdHigh, originalName: "awal-b.png", mimeType: "image/png", sizeBytes: 2048 },
        { id: laterId, originalName: "terbaru.png", mimeType: "image/png", sizeBytes: 3072 },
      ]);
      const first = detail.attachments?.[0];
      expect(first).toBeDefined();
      if (!first) throw new Error("Expected first attachment");
      expect(Object.keys(first).sort()).toEqual(["id", "mimeType", "originalName", "sizeBytes"]);
    } finally {
      await db
        .delete(ticketAttachments)
        .where(inArray(ticketAttachments.id, [tieIdLow, tieIdHigh, laterId]));
    }
  });

  it("returns safe attachment metadata on assigned ticket detail for assigned Agent (AC-11.10)", async () => {
    const [inserted] = await db
      .insert(ticketAttachments)
      .values({
        ticketId: fx.assignedTicketId,
        uploadedById: fx.creatorActor.userId,
        originalName: "bukti-agent.jpg",
        mimeType: "image/jpeg",
        sizeBytes: 4096,
        storageKey: `${fx.assignedTicketId}/secret-agent.jpg`,
        sha256: "d".repeat(64),
      })
      .returning({ id: ticketAttachments.id });
    expect(inserted).toBeDefined();
    if (!inserted) throw new Error("Expected inserted agent attachment");

    try {
      const detail = await ticketDetailService.getTicketDetail(
        fx.assignedAgentActor,
        fx.assignedTicketId,
      );
      expect(detail.assignee?.id).toBe(fx.assignedAgentActor.userId);
      expect(detail.attachmentCount).toBe(1);
      expect(detail.attachments).toEqual([
        {
          id: inserted.id,
          originalName: "bukti-agent.jpg",
          mimeType: "image/jpeg",
          sizeBytes: 4096,
        },
      ]);
      const first = detail.attachments?.[0];
      expect(first).toBeDefined();
      if (!first) throw new Error("Expected agent attachment");
      expect(Object.keys(first).sort()).toEqual(["id", "mimeType", "originalName", "sizeBytes"]);
    } finally {
      await db.delete(ticketAttachments).where(eq(ticketAttachments.id, inserted.id));
    }
  });
});
