import { ATTACHMENT_MAX_TOTAL_BYTES, ERROR_CODES, type TicketDto } from "@fasticket/shared";
import { and, eq, isNull, sql } from "drizzle-orm";
import type { Actor } from "../../shared/auth";
import { type DbExecutor, db } from "../../shared/db/client";
import { ticketAttachments, tickets } from "../../shared/db/schema";
import { DomainError, notFoundError, validationError } from "../../shared/errors";
import type { RequestMeta } from "../../shared/http";
import { type RecordAuditInput, recordAudit } from "../audit/service";
import {
  ATTACHMENT_ERROR_MSG,
  type AttachmentStore,
  allocateAttachmentStorageKey,
  localAttachmentStore,
  type ValidatedAttachment,
  validateUploadedAttachments,
} from "./attachment-store";
import { isTicketVisibleToActor } from "./query";
import { type AttachmentInsertRow, drizzleTicketsRepository } from "./repository";

export interface TicketAttachmentDto {
  id: string;
  ticketId: string;
  originalName: string;
  mimeType: string;
  sizeBytes: number;
  createdAt: string;
}

export interface TicketAttachmentRepository {
  runInTransaction<T>(fn: (tx: DbExecutor) => Promise<T>): Promise<T>;
  findTicketDtoById(id: string, executor?: DbExecutor): Promise<TicketDto | null>;
  lockTicketForUpdate(id: string, executor?: DbExecutor): Promise<boolean>;
  sumAttachmentBytes(ticketId: string, executor?: DbExecutor): Promise<number>;
  insertAttachmentsReturning(
    rows: readonly AttachmentInsertRow[],
    executor?: DbExecutor,
  ): Promise<TicketAttachmentDto[]>;
}

export interface TicketAttachmentServiceDeps {
  repository: TicketAttachmentRepository;
  attachmentStore: AttachmentStore;
  recordAudit: (input: RecordAuditInput, tx?: DbExecutor) => Promise<void>;
}

export interface TicketAttachmentService {
  addAttachments(
    actor: Actor,
    ticketId: string,
    files: readonly File[],
    meta: RequestMeta,
  ): Promise<TicketAttachmentDto[]>;
}

export const drizzleTicketAttachmentRepository: TicketAttachmentRepository = {
  runInTransaction(fn) {
    return db.transaction((tx) => fn(tx));
  },

  findTicketDtoById(id, executor = db) {
    return drizzleTicketsRepository.findTicketDtoById(id, executor);
  },

  async lockTicketForUpdate(id, executor = db) {
    const rows = await executor
      .select({ id: tickets.id })
      .from(tickets)
      .where(and(eq(tickets.id, id), isNull(tickets.deletedAt)))
      .for("update");
    return rows.length > 0;
  },

  async sumAttachmentBytes(ticketId, executor = db) {
    const rows = await executor
      .select({ total: sql<number>`coalesce(sum(${ticketAttachments.sizeBytes}), 0)` })
      .from(ticketAttachments)
      .where(eq(ticketAttachments.ticketId, ticketId));
    return Number(rows[0]?.total ?? 0);
  },

  async insertAttachmentsReturning(rows, executor = db) {
    if (rows.length === 0) return [];
    const inserted = await executor
      .insert(ticketAttachments)
      .values([...rows])
      .returning({
        id: ticketAttachments.id,
        ticketId: ticketAttachments.ticketId,
        originalName: ticketAttachments.originalName,
        mimeType: ticketAttachments.mimeType,
        sizeBytes: ticketAttachments.sizeBytes,
        createdAt: ticketAttachments.createdAt,
      });
    return inserted.map((row) => ({ ...row, createdAt: row.createdAt.toISOString() }));
  },
};

function assertTicketVisible(actor: Actor, ticket: TicketDto | null): TicketDto {
  if (!ticket) throw notFoundError("Tiket tidak ditemukan.");
  const visible = isTicketVisibleToActor(actor, {
    createdById: ticket.createdBy.id,
    assigneeId: ticket.assignee?.id ?? null,
    destinationDivisionId: ticket.destinationDivision.id,
  });
  if (!visible) throw notFoundError("Tiket tidak ditemukan.");
  return ticket;
}

function attachmentTooLargeError(): DomainError {
  return new DomainError(ERROR_CODES.ATTACHMENT_TOO_LARGE, 422, ATTACHMENT_ERROR_MSG, [
    { field: "attachments", message: ATTACHMENT_ERROR_MSG },
  ]);
}

async function storeFiles(
  deps: TicketAttachmentServiceDeps,
  ticketId: string,
  uploadedById: string,
  validated: readonly ValidatedAttachment[],
): Promise<AttachmentInsertRow[]> {
  const rows: AttachmentInsertRow[] = [];
  try {
    for (const item of validated) {
      const storageKey = allocateAttachmentStorageKey(ticketId, item.ext);
      const saved = await deps.attachmentStore.put(ticketId, item, storageKey);
      rows.push({
        ticketId,
        uploadedById,
        originalName: item.originalName,
        mimeType: item.mimeType,
        sizeBytes: saved.sizeBytes,
        storageKey: saved.storageKey,
        sha256: saved.sha256,
      });
    }
    return rows;
  } catch (error) {
    await Promise.all(rows.map((row) => deps.attachmentStore.delete(row.storageKey)));
    throw error;
  }
}

export function createTicketAttachmentService(
  deps: TicketAttachmentServiceDeps,
): TicketAttachmentService {
  return {
    async addAttachments(actor, ticketId, files, meta) {
      const ticket = assertTicketVisible(actor, await deps.repository.findTicketDtoById(ticketId));

      if (files.length === 0) {
        throw validationError("Pilih minimal satu lampiran.", [
          { field: "attachments", message: "Pilih minimal satu lampiran." },
        ]);
      }

      const validated = await validateUploadedAttachments(files);
      const newBytes = validated.reduce((total, item) => total + item.sizeBytes, 0);
      const existingBytes = await deps.repository.sumAttachmentBytes(ticketId);
      if (existingBytes + newBytes > ATTACHMENT_MAX_TOTAL_BYTES) {
        throw attachmentTooLargeError();
      }

      const rows = await storeFiles(deps, ticketId, actor.userId, validated);
      try {
        return await deps.repository.runInTransaction(async (tx) => {
          const locked = await deps.repository.lockTicketForUpdate(ticketId, tx);
          if (!locked) throw notFoundError("Tiket tidak ditemukan.");

          const currentBytes = await deps.repository.sumAttachmentBytes(ticketId, tx);
          if (currentBytes + newBytes > ATTACHMENT_MAX_TOTAL_BYTES) {
            throw attachmentTooLargeError();
          }

          const inserted = await deps.repository.insertAttachmentsReturning(rows, tx);
          await deps.recordAudit(
            {
              actorUserId: actor.userId,
              action: "ticket.attachment_added",
              entityType: "ticket",
              entityId: ticketId,
              metadata: {
                ticketCode: ticket.code,
                attachmentCount: inserted.length,
                totalBytes: newBytes,
              },
              ipAddress: meta.ipAddress,
              userAgent: meta.userAgent,
            },
            tx,
          );
          return inserted;
        });
      } catch (error) {
        await Promise.all(rows.map((row) => deps.attachmentStore.delete(row.storageKey)));
        throw error;
      }
    },
  };
}

export const ticketAttachmentService: TicketAttachmentService = createTicketAttachmentService({
  repository: drizzleTicketAttachmentRepository,
  attachmentStore: localAttachmentStore,
  recordAudit,
});
