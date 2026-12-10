import {
  type ApiCollection,
  buildPaginationMeta,
  DEFAULT_PAGE,
  DEFAULT_PAGE_SIZE,
  type ListTicketCommentsQuery,
  type SortOrder,
  type TicketCommentDto,
} from "@fasticket/shared";
import { and, asc, desc, eq, isNull, sql } from "drizzle-orm";
import type { Actor } from "../../shared/auth";
import { type DbExecutor, db } from "../../shared/db/client";
import { ticketComments, tickets } from "../../shared/db/schema";
import { notFoundError, validationError } from "../../shared/errors";
import { emitDomainEvent } from "../../shared/events";
import type { RequestMeta } from "../../shared/http";
import { type RecordAuditInput, recordAudit } from "../audit/service";
import { findUsersSummaryByIds, type UserSummaryRef } from "../users/service";
import { isTicketVisibleToActor, type TicketScopeTarget } from "./query";

export interface TicketCommentRecord {
  id: string;
  ticketId: string;
  authorId: string;
  body: string;
  createdAt: Date;
}

export interface TicketCommentsRepository {
  runInTransaction<T>(fn: (tx: DbExecutor) => Promise<T>): Promise<T>;
  findTicketScope(id: string, executor?: DbExecutor): Promise<TicketScopeTarget | null>;
  lockActiveTicketForShare(id: string, executor?: DbExecutor): Promise<TicketScopeTarget | null>;
  listComments(
    ticketId: string,
    input: { page: number; pageSize: number; order: SortOrder },
    executor?: DbExecutor,
  ): Promise<{ items: TicketCommentRecord[]; total: number }>;
  insertComment(
    input: { ticketId: string; authorId: string; body: string },
    executor?: DbExecutor,
  ): Promise<TicketCommentRecord>;
}

export interface TicketCommentsServiceDeps {
  repository: TicketCommentsRepository;
  findUsersSummaryByIds: (ids: readonly string[]) => Promise<ReadonlyMap<string, UserSummaryRef>>;
  recordAudit: (input: RecordAuditInput, tx?: DbExecutor) => Promise<void>;
  emitCommentAdded: (payload: { ticketId: string; commentId: string }) => Promise<void>;
}

export interface TicketCommentsService {
  listComments(
    actor: Actor,
    ticketId: string,
    query: ListTicketCommentsQuery,
  ): Promise<ApiCollection<TicketCommentDto>>;
  addComment(
    actor: Actor,
    ticketId: string,
    rawBody: string,
    meta: RequestMeta,
  ): Promise<TicketCommentDto>;
}

const SCOPE_COLUMNS = {
  createdById: tickets.createdById,
  assigneeId: tickets.assigneeId,
  destinationDivisionId: tickets.destinationDivisionId,
} as const;

export const drizzleTicketCommentsRepository: TicketCommentsRepository = {
  runInTransaction(fn) {
    return db.transaction((tx) => fn(tx));
  },

  async findTicketScope(id, executor = db) {
    const rows = await executor
      .select(SCOPE_COLUMNS)
      .from(tickets)
      .where(and(eq(tickets.id, id), isNull(tickets.deletedAt)))
      .limit(1);
    return rows[0] ?? null;
  },

  async lockActiveTicketForShare(id, executor = db) {
    const rows = await executor
      .select(SCOPE_COLUMNS)
      .from(tickets)
      .where(and(eq(tickets.id, id), isNull(tickets.deletedAt)))
      .for("share")
      .limit(1);
    return rows[0] ?? null;
  },

  async listComments(ticketId, input, executor = db) {
    const offset = (input.page - 1) * input.pageSize;
    const orderClause =
      input.order === "desc"
        ? [desc(ticketComments.createdAt), desc(ticketComments.id)]
        : [asc(ticketComments.createdAt), asc(ticketComments.id)];

    const [items, countRows] = await Promise.all([
      executor
        .select()
        .from(ticketComments)
        .where(eq(ticketComments.ticketId, ticketId))
        .orderBy(...orderClause)
        .limit(input.pageSize)
        .offset(offset),
      executor
        .select({ count: sql<number>`count(*)::int` })
        .from(ticketComments)
        .where(eq(ticketComments.ticketId, ticketId)),
    ]);

    return { items, total: countRows[0]?.count ?? 0 };
  },

  async insertComment(input, executor = db) {
    const rows = await executor.insert(ticketComments).values(input).returning();
    const created = rows[0];
    if (!created) throw new Error("Failed to insert comment");
    return created;
  },
};

function toCommentDto(
  row: TicketCommentRecord,
  usersById: ReadonlyMap<string, UserSummaryRef>,
): TicketCommentDto {
  const author = usersById.get(row.authorId) ?? {
    id: row.authorId,
    name: "Unknown",
    username: "unknown",
  };
  return {
    id: row.id,
    ticketId: row.ticketId,
    body: row.body,
    author,
    createdAt: row.createdAt.toISOString(),
  };
}

export function createTicketCommentsService(
  deps: TicketCommentsServiceDeps,
): TicketCommentsService {
  return {
    async listComments(actor, ticketId, query) {
      const scope = await deps.repository.findTicketScope(ticketId);
      if (!scope || !isTicketVisibleToActor(actor, scope)) {
        throw notFoundError("Tiket tidak ditemukan.");
      }

      const page = query.page ?? DEFAULT_PAGE;
      const pageSize = query.pageSize ?? DEFAULT_PAGE_SIZE;
      const order = query.order ?? "asc";

      const result = await deps.repository.listComments(ticketId, { page, pageSize, order });
      const usersById = await deps.findUsersSummaryByIds(result.items.map((item) => item.authorId));

      return {
        data: result.items.map((item) => toCommentDto(item, usersById)),
        meta: buildPaginationMeta(page, pageSize, result.total),
      };
    },

    async addComment(actor, ticketId, rawBody, meta) {
      const body = rawBody.trim();
      if (body.length === 0) {
        throw validationError("Komentar tidak boleh kosong.", [
          { field: "body", message: "Komentar tidak boleh kosong." },
        ]);
      }

      const created = await deps.repository.runInTransaction(async (tx) => {
        const scope = await deps.repository.lockActiveTicketForShare(ticketId, tx);
        if (!scope || !isTicketVisibleToActor(actor, scope)) {
          throw notFoundError("Tiket tidak ditemukan.");
        }

        const inserted = await deps.repository.insertComment(
          { ticketId, authorId: actor.userId, body },
          tx,
        );
        await deps.recordAudit(
          {
            actorUserId: actor.userId,
            action: "ticket.comment_added",
            entityType: "ticket",
            entityId: ticketId,
            metadata: { commentId: inserted.id },
            ipAddress: meta.ipAddress,
            userAgent: meta.userAgent,
          },
          tx,
        );
        return inserted;
      });

      await deps.emitCommentAdded({ ticketId, commentId: created.id });
      const usersById = await deps.findUsersSummaryByIds([created.authorId]);
      return toCommentDto(created, usersById);
    },
  };
}

export const ticketCommentsService = createTicketCommentsService({
  repository: drizzleTicketCommentsRepository,
  findUsersSummaryByIds,
  recordAudit,
  emitCommentAdded: async (payload) => {
    await emitDomainEvent({
      type: "ticket.comment_added",
      payload,
      occurredAt: new Date(),
    });
  },
});
