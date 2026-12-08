import { DEFAULT_TICKET_PRIORITY, type TicketDto } from "@fasticket/shared";
import type { Actor } from "../../shared/auth";
import type { DbExecutor } from "../../shared/db/client";
import { getPgErrorInfo, notFoundError, validationError } from "../../shared/errors";
import { emitDomainEvent } from "../../shared/events";
import type { RequestMeta } from "../../shared/http";
import { type RecordAuditInput, recordAudit } from "../audit/service";
import { type NotificationInsertRow, notifyUsers } from "../notifications/service";
import {
  type ActiveEntityRef,
  findActiveCategoryById,
  findActiveDivisionById,
  findActiveProjectById,
} from "../organization/service";
import { findDivisionHeadUserIds } from "../users/lookups";
import {
  type AttachmentStore,
  localAttachmentStore,
  type ValidatedAttachment,
  validateUploadedAttachments,
} from "./attachment-store";
import {
  type AttachmentInsertRow,
  drizzleTicketsRepository,
  type TicketsRepository,
} from "./repository";
import { formatTicketCode, getJakartaDayParts } from "./ticket-code";

const PG_UNIQUE_VIOLATION = "23505";

export interface CreateTicketCommand {
  title: string;
  description: string;
  categoryId: string;
  destinationDivisionId: string;
  projectId: string | null;
  attachments: File[];
}

export interface CreateTicketServiceDeps {
  repository: TicketsRepository;
  findActiveCategoryById: (id: string, tx?: DbExecutor) => Promise<ActiveEntityRef | null>;
  findActiveDivisionById: (id: string, tx?: DbExecutor) => Promise<ActiveEntityRef | null>;
  findActiveProjectById: (id: string, tx?: DbExecutor) => Promise<ActiveEntityRef | null>;
  findDivisionHeadUserIds: (divisionId: string, tx?: DbExecutor) => Promise<string[]>;
  notifyUsers: (rows: readonly NotificationInsertRow[], tx?: DbExecutor) => Promise<void>;
  recordAudit: (input: RecordAuditInput, tx?: DbExecutor) => Promise<void>;
  attachmentStore: AttachmentStore;
  emitTicketCreated: (ticket: TicketDto) => Promise<void>;
  now: () => Date;
}

export interface CreateTicketService {
  createTicket(actor: Actor, input: CreateTicketCommand, meta: RequestMeta): Promise<TicketDto>;
}

async function validateTicketReferences(
  deps: CreateTicketServiceDeps,
  input: CreateTicketCommand,
  tx: DbExecutor,
): Promise<void> {
  // Lock category, destination division, and optional project FOR SHARE inside
  // the insert transaction so concurrent archival cannot commit first.
  const category = await deps.findActiveCategoryById(input.categoryId, tx);
  if (!category) {
    throw validationError("Kategori tidak ditemukan.", [
      { field: "categoryId", message: "Kategori tidak valid." },
    ]);
  }
  const division = await deps.findActiveDivisionById(input.destinationDivisionId, tx);
  if (!division) {
    throw validationError("Divisi tujuan tidak ditemukan.", [
      { field: "destinationDivisionId", message: "Divisi tujuan tidak valid." },
    ]);
  }
  if (input.projectId) {
    const project = await deps.findActiveProjectById(input.projectId, tx);
    if (!project) {
      throw validationError("Project tidak ditemukan.", [
        { field: "projectId", message: "Project tidak valid." },
      ]);
    }
  }
}

async function persistAttachmentsForTicket(
  store: AttachmentStore,
  ticketId: string,
  uploadedById: string,
  validated: readonly ValidatedAttachment[],
): Promise<AttachmentInsertRow[]> {
  const stored: AttachmentInsertRow[] = [];
  try {
    for (const item of validated) {
      const saved = await store.put(ticketId, item);
      stored.push({
        ticketId,
        uploadedById,
        originalName: item.originalName,
        mimeType: item.mimeType,
        sizeBytes: saved.sizeBytes,
        storageKey: saved.storageKey,
        sha256: saved.sha256,
      });
    }
    return stored;
  } catch (error) {
    await Promise.all(stored.map((item) => store.delete(item.storageKey)));
    throw error;
  }
}

async function insertTicketWithCodeRetry(
  deps: CreateTicketServiceDeps,
  actor: Actor,
  input: CreateTicketCommand,
  validatedFiles: readonly ValidatedAttachment[],
  meta: RequestMeta,
): Promise<{ ticketId: string; code: string; storedKeys: string[] }> {
  const { isoDay, compactDay } = getJakartaDayParts(deps.now());
  const storedKeys: string[] = [];

  try {
    return await deps.repository.runInTransaction(async (tx) => {
      await validateTicketReferences(deps, input, tx);
      const sequence = await deps.repository.nextDailyTicketNumber(isoDay, tx);
      const code = formatTicketCode(compactDay, sequence);
      const ticketId = await deps.repository.insertTicket(
        {
          ticketCode: code,
          title: input.title,
          description: input.description,
          categoryId: input.categoryId,
          projectId: input.projectId,
          destinationDivisionId: input.destinationDivisionId,
          createdById: actor.userId,
          priority: DEFAULT_TICKET_PRIORITY,
          status: "Open",
        },
        tx,
      );

      if (validatedFiles.length > 0) {
        const attachmentRows = await persistAttachmentsForTicket(
          deps.attachmentStore,
          ticketId,
          actor.userId,
          validatedFiles,
        );
        storedKeys.push(...attachmentRows.map((row) => row.storageKey));
        await deps.repository.insertAttachments(attachmentRows, tx);
      }

      const headIds = await deps.findDivisionHeadUserIds(input.destinationDivisionId, tx);
      await deps.notifyUsers(
        headIds.map((userId) => ({
          userId,
          ticketId,
          type: "ticket_created",
          title: `Tiket baru ${code}`,
          body: input.title,
        })),
        tx,
      );

      await deps.recordAudit(
        {
          actorUserId: actor.userId,
          action: "ticket.created",
          entityType: "ticket",
          entityId: ticketId,
          metadata: {
            ticketCode: code,
            categoryId: input.categoryId,
            destinationDivisionId: input.destinationDivisionId,
            projectId: input.projectId,
            attachmentCount: validatedFiles.length,
          },
          ipAddress: meta.ipAddress,
          userAgent: meta.userAgent,
        },
        tx,
      );

      return { ticketId, code, storedKeys };
    });
  } catch (error) {
    await Promise.all(storedKeys.map((key) => deps.attachmentStore.delete(key)));
    throw error;
  }
}

export function createTicketCreator(deps: CreateTicketServiceDeps): CreateTicketService {
  return {
    async createTicket(actor, input, meta) {
      const validatedFiles = await validateUploadedAttachments(input.attachments);

      let created: { ticketId: string; code: string; storedKeys: string[] };
      try {
        created = await insertTicketWithCodeRetry(deps, actor, input, validatedFiles, meta);
      } catch (error) {
        const pgInfo = getPgErrorInfo(error);
        if (pgInfo?.code === PG_UNIQUE_VIOLATION) {
          created = await insertTicketWithCodeRetry(deps, actor, input, validatedFiles, meta);
        } else {
          throw error;
        }
      }

      const dto = await deps.repository.findTicketDtoById(created.ticketId);
      if (!dto) throw notFoundError("Tiket tidak ditemukan.");
      await deps.emitTicketCreated(dto);
      return dto;
    },
  };
}

export const ticketCreatorService: CreateTicketService = createTicketCreator({
  repository: drizzleTicketsRepository,
  findActiveCategoryById,
  findActiveDivisionById,
  findActiveProjectById,
  findDivisionHeadUserIds,
  notifyUsers,
  recordAudit,
  attachmentStore: localAttachmentStore,
  emitTicketCreated: async (ticket) => {
    await emitDomainEvent({
      type: "ticket.created",
      payload: { ticketId: ticket.id, ticketCode: ticket.code },
      occurredAt: new Date(),
    });
  },
  now: () => new Date(),
});
