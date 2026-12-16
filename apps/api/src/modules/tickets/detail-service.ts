import {
  ERROR_CODES,
  type TicketAttachmentSummary,
  type TicketDto,
  type TicketStatus,
} from "@fasticket/shared";
import { and, asc, eq, isNull } from "drizzle-orm";
import type { Actor } from "../../shared/auth";
import { type DbExecutor, db } from "../../shared/db/client";
import { ticketAttachments, tickets } from "../../shared/db/schema";
import { DomainError, notFoundError } from "../../shared/errors";
import { emitDomainEvent } from "../../shared/events";
import type { RequestMeta } from "../../shared/http";
import { type RecordAuditInput, recordAudit } from "../audit/service";
import { type AttachmentStore, localAttachmentStore } from "./attachment-store";
import { isTicketVisibleToActor } from "./query";
import { drizzleTicketsRepository } from "./repository";
import { evaluateTicketTransition } from "./state-machine";

export interface AttachmentRecord {
  id: string;
  ticketId: string;
  originalName: string;
  mimeType: string;
  sizeBytes: number;
  storageKey: string;
}

export interface AttachmentDownloadResult {
  originalName: string;
  mimeType: string;
  bytes: Uint8Array;
}

export interface TicketDetailRepository {
  runInTransaction<T>(fn: (tx: DbExecutor) => Promise<T>): Promise<T>;
  findTicketDtoById(id: string, executor?: DbExecutor): Promise<TicketDto | null>;
  conditionalAcknowledge(
    id: string,
    fromStatus: TicketStatus,
    toStatus: TicketStatus,
    acknowledgedAt: Date,
    executor?: DbExecutor,
  ): Promise<boolean>;
  findAttachmentById(id: string, executor?: DbExecutor): Promise<AttachmentRecord | null>;
  findAttachmentsByTicketId(
    ticketId: string,
    executor?: DbExecutor,
  ): Promise<TicketAttachmentSummary[]>;
}

export interface TicketDetailServiceDeps {
  repository: TicketDetailRepository;
  attachmentStore: AttachmentStore;
  recordAudit: (input: RecordAuditInput, tx?: DbExecutor) => Promise<void>;
  emitStatusChanged: (payload: {
    ticketId: string;
    from: TicketStatus;
    to: TicketStatus;
  }) => Promise<void>;
  now: () => Date;
}

export interface TicketDetailService {
  getTicketDetail(actor: Actor, id: string): Promise<TicketDto>;
  acknowledgeTicket(actor: Actor, id: string, meta: RequestMeta): Promise<TicketDto>;
  downloadAttachment(actor: Actor, attachmentId: string): Promise<AttachmentDownloadResult>;
}

export const drizzleTicketDetailRepository: TicketDetailRepository = {
  runInTransaction(fn) {
    return db.transaction((tx) => fn(tx));
  },

  findTicketDtoById(id, executor = db) {
    return drizzleTicketsRepository.findTicketDtoById(id, executor);
  },

  async conditionalAcknowledge(id, fromStatus, toStatus, acknowledgedAt, executor = db) {
    const rows = await executor
      .update(tickets)
      .set({ status: toStatus, acknowledgedAt, updatedAt: acknowledgedAt })
      .where(and(eq(tickets.id, id), eq(tickets.status, fromStatus), isNull(tickets.deletedAt)))
      .returning({ id: tickets.id });
    return rows.length > 0;
  },

  async findAttachmentById(id, executor = db) {
    const rows = await executor
      .select({
        id: ticketAttachments.id,
        ticketId: ticketAttachments.ticketId,
        originalName: ticketAttachments.originalName,
        mimeType: ticketAttachments.mimeType,
        sizeBytes: ticketAttachments.sizeBytes,
        storageKey: ticketAttachments.storageKey,
      })
      .from(ticketAttachments)
      .where(eq(ticketAttachments.id, id))
      .limit(1);
    return rows[0] ?? null;
  },

  async findAttachmentsByTicketId(ticketId, executor = db) {
    return executor
      .select({
        id: ticketAttachments.id,
        originalName: ticketAttachments.originalName,
        mimeType: ticketAttachments.mimeType,
        sizeBytes: ticketAttachments.sizeBytes,
      })
      .from(ticketAttachments)
      .where(eq(ticketAttachments.ticketId, ticketId))
      .orderBy(asc(ticketAttachments.createdAt), asc(ticketAttachments.id));
  },
};

function assertTicketInScope(actor: Actor, ticket: TicketDto | null): TicketDto {
  if (!ticket) throw notFoundError("Tiket tidak ditemukan.");
  const visible = isTicketVisibleToActor(actor, {
    createdById: ticket.createdBy.id,
    assigneeId: ticket.assignee?.id ?? null,
    destinationDivisionId: ticket.destinationDivision.id,
  });
  if (!visible) throw notFoundError("Tiket tidak ditemukan.");
  return ticket;
}

export function createTicketDetailService(deps: TicketDetailServiceDeps): TicketDetailService {
  return {
    async getTicketDetail(actor, id) {
      const ticket = assertTicketInScope(actor, await deps.repository.findTicketDtoById(id));
      const attachments = await deps.repository.findAttachmentsByTicketId(ticket.id);
      return { ...ticket, attachments };
    },

    async acknowledgeTicket(actor, id, meta) {
      const ticket = assertTicketInScope(actor, await deps.repository.findTicketDtoById(id));
      const decision = evaluateTicketTransition(
        actor,
        {
          status: ticket.status,
          destinationDivisionId: ticket.destinationDivision.id,
          createdById: ticket.createdBy.id,
          assigneeId: ticket.assignee?.id ?? null,
        },
        "acknowledge",
      );

      if (decision.isNoop) {
        const attachments = await deps.repository.findAttachmentsByTicketId(ticket.id);
        return { ...ticket, attachments };
      }

      const now = deps.now();
      await deps.repository.runInTransaction(async (tx) => {
        const updated = await deps.repository.conditionalAcknowledge(
          id,
          decision.from,
          decision.to,
          now,
          tx,
        );
        if (!updated) {
          throw new DomainError(ERROR_CODES.CONFLICT, 409, "Status tiket telah berubah.");
        }
        await deps.recordAudit(
          {
            actorUserId: actor.userId,
            action: "ticket.status_changed",
            entityType: "ticket",
            entityId: id,
            metadata: { from: decision.from, to: decision.to },
            ipAddress: meta.ipAddress,
            userAgent: meta.userAgent,
          },
          tx,
        );
      });

      const [refreshed, attachments] = await Promise.all([
        deps.repository.findTicketDtoById(id),
        deps.repository.findAttachmentsByTicketId(id),
      ]);
      if (!refreshed) throw notFoundError("Tiket tidak ditemukan.");
      await deps.emitStatusChanged({ ticketId: id, from: decision.from, to: decision.to });
      return { ...refreshed, attachments };
    },

    async downloadAttachment(actor, attachmentId) {
      const attachment = await deps.repository.findAttachmentById(attachmentId);
      if (!attachment) throw notFoundError("Lampiran tidak ditemukan.");

      const parent = await deps.repository.findTicketDtoById(attachment.ticketId);
      assertTicketInScope(actor, parent);

      const bytes = await deps.attachmentStore.get(attachment.storageKey);
      if (!bytes) throw notFoundError("Lampiran tidak ditemukan.");

      return {
        originalName: attachment.originalName,
        mimeType: attachment.mimeType,
        bytes,
      };
    },
  };
}

export const ticketDetailService: TicketDetailService = createTicketDetailService({
  repository: drizzleTicketDetailRepository,
  attachmentStore: localAttachmentStore,
  recordAudit,
  emitStatusChanged: async (payload) => {
    await emitDomainEvent({
      type: "ticket.status_changed",
      payload,
      occurredAt: new Date(),
    });
  },
  now: () => new Date(),
});
