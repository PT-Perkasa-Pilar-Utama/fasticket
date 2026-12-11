import {
  ERROR_CODES,
  type PendingTicketInput,
  type TicketDto,
  type TicketStatus,
} from "@fasticket/shared";
import { and, eq, isNull } from "drizzle-orm";
import type { Actor } from "../../shared/auth";
import { type DbExecutor, db } from "../../shared/db/client";
import { tickets } from "../../shared/db/schema";
import { DomainError, notFoundError, validationError } from "../../shared/errors";
import { emitDomainEvent } from "../../shared/events";
import type { RequestMeta } from "../../shared/http";
import { type RecordAuditInput, recordAudit } from "../audit/service";
import { type NotificationInsertRow, notifyUsers } from "../notifications/service";
import { isTicketVisibleToActor } from "./query";
import { drizzleTicketsRepository } from "./repository";
import { evaluateTicketTransition } from "./state-machine";

export interface TicketPendingRepository {
  runInTransaction<T>(fn: (tx: DbExecutor) => Promise<T>): Promise<T>;
  findTicketDtoById(id: string, executor?: DbExecutor): Promise<TicketDto | null>;
  conditionalMarkPending(
    id: string,
    input: PendingTicketInput,
    now: Date,
    executor?: DbExecutor,
  ): Promise<boolean>;
  conditionalResume(id: string, now: Date, executor?: DbExecutor): Promise<boolean>;
}

export interface TicketPendingServiceDeps {
  repository: TicketPendingRepository;
  notifyUsers: (rows: readonly NotificationInsertRow[], tx?: DbExecutor) => Promise<void>;
  recordAudit: (input: RecordAuditInput, tx?: DbExecutor) => Promise<void>;
  emitStatusChanged: (payload: {
    ticketId: string;
    from: TicketStatus;
    to: TicketStatus;
  }) => Promise<void>;
  now: () => Date;
}

export interface TicketPendingService {
  markPending(
    actor: Actor,
    ticketId: string,
    input: PendingTicketInput,
    meta: RequestMeta,
  ): Promise<TicketDto>;
  resumeTicket(actor: Actor, ticketId: string, meta: RequestMeta): Promise<TicketDto>;
}

export const drizzleTicketPendingRepository: TicketPendingRepository = {
  runInTransaction(fn) {
    return db.transaction((tx) => fn(tx));
  },

  findTicketDtoById(id, executor = db) {
    return drizzleTicketsRepository.findTicketDtoById(id, executor);
  },

  async conditionalMarkPending(id, input, now, executor = db) {
    const rows = await executor
      .update(tickets)
      .set({
        status: "Pending",
        pendingEstimate: input.estimate,
        pendingRange: input.range,
        pendingReason: input.reason.trim(),
        pendingAt: now,
        updatedAt: now,
      })
      .where(and(eq(tickets.id, id), eq(tickets.status, "In Progress"), isNull(tickets.deletedAt)))
      .returning({ id: tickets.id });
    return rows.length > 0;
  },

  async conditionalResume(id, now, executor = db) {
    const rows = await executor
      .update(tickets)
      .set({
        status: "In Progress",
        updatedAt: now,
      })
      .where(and(eq(tickets.id, id), eq(tickets.status, "Pending"), isNull(tickets.deletedAt)))
      .returning({ id: tickets.id });
    return rows.length > 0;
  },
};

async function loadVisibleTicket(
  repo: TicketPendingRepository,
  actor: Actor,
  ticketId: string,
): Promise<TicketDto> {
  const ticket = await repo.findTicketDtoById(ticketId);
  if (
    !ticket ||
    !isTicketVisibleToActor(actor, {
      createdById: ticket.createdBy.id,
      assigneeId: ticket.assignee?.id ?? null,
      destinationDivisionId: ticket.destinationDivision.id,
    })
  ) {
    throw notFoundError("Tiket tidak ditemukan.");
  }
  return ticket;
}

const PENDING_REASON_MIN_LENGTH = 3;
const PENDING_REASON_MAX_LENGTH = 1000;

function normalizePendingReason(rawReason: string): string {
  const trimmed = rawReason.trim();
  if (trimmed.length < PENDING_REASON_MIN_LENGTH || trimmed.length > PENDING_REASON_MAX_LENGTH) {
    throw validationError("Alasan pending harus terdiri dari 3 hingga 1.000 karakter.", [
      {
        field: "reason",
        message: "Alasan pending harus terdiri dari 3 hingga 1.000 karakter.",
      },
    ]);
  }
  return trimmed;
}

export function createTicketPendingService(deps: TicketPendingServiceDeps): TicketPendingService {
  return {
    async markPending(actor, ticketId, input, meta) {
      const normalizedReason = normalizePendingReason(input.reason);
      const normalizedInput: PendingTicketInput = { ...input, reason: normalizedReason };
      const ticket = await loadVisibleTicket(deps.repository, actor, ticketId);
      const decision = evaluateTicketTransition(
        actor,
        {
          status: ticket.status,
          destinationDivisionId: ticket.destinationDivision.id,
          createdById: ticket.createdBy.id,
          assigneeId: ticket.assignee?.id ?? null,
        },
        "pending",
      );

      await deps.repository.runInTransaction(async (tx) => {
        const updated = await deps.repository.conditionalMarkPending(
          ticketId,
          normalizedInput,
          deps.now(),
          tx,
        );
        if (!updated) {
          throw new DomainError(ERROR_CODES.CONFLICT, 409, "Status tiket telah berubah.");
        }

        await deps.notifyUsers(
          [
            {
              userId: ticket.createdBy.id,
              ticketId: ticket.id,
              type: "ticket_pending",
              title: `Tiket ${ticket.code} berstatus Pending`,
              body: normalizedReason,
            },
          ],
          tx,
        );

        await deps.recordAudit(
          {
            actorUserId: actor.userId,
            action: "ticket.status_changed",
            entityType: "ticket",
            entityId: ticketId,
            metadata: {
              from: decision.from,
              to: decision.to,
              estimate: input.estimate,
              range: input.range,
            },
            ipAddress: meta.ipAddress,
            userAgent: meta.userAgent,
          },
          tx,
        );
      });

      const refreshed = await deps.repository.findTicketDtoById(ticketId);
      if (!refreshed) throw notFoundError("Tiket tidak ditemukan.");
      await deps.emitStatusChanged({ ticketId, from: decision.from, to: decision.to });
      return refreshed;
    },

    async resumeTicket(actor, ticketId, meta) {
      const ticket = await loadVisibleTicket(deps.repository, actor, ticketId);
      const decision = evaluateTicketTransition(
        actor,
        {
          status: ticket.status,
          destinationDivisionId: ticket.destinationDivision.id,
          createdById: ticket.createdBy.id,
          assigneeId: ticket.assignee?.id ?? null,
        },
        "resume",
      );

      await deps.repository.runInTransaction(async (tx) => {
        const updated = await deps.repository.conditionalResume(ticketId, deps.now(), tx);
        if (!updated) {
          throw new DomainError(ERROR_CODES.CONFLICT, 409, "Status tiket telah berubah.");
        }

        await deps.recordAudit(
          {
            actorUserId: actor.userId,
            action: "ticket.status_changed",
            entityType: "ticket",
            entityId: ticketId,
            metadata: { from: decision.from, to: decision.to },
            ipAddress: meta.ipAddress,
            userAgent: meta.userAgent,
          },
          tx,
        );
      });

      const refreshed = await deps.repository.findTicketDtoById(ticketId);
      if (!refreshed) throw notFoundError("Tiket tidak ditemukan.");
      await deps.emitStatusChanged({ ticketId, from: decision.from, to: decision.to });
      return refreshed;
    },
  };
}

export const ticketPendingService = createTicketPendingService({
  repository: drizzleTicketPendingRepository,
  notifyUsers,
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
