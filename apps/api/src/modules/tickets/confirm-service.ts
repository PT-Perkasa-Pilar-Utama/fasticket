import { ERROR_CODES, type TicketDto, type TicketStatus } from "@fasticket/shared";
import { and, eq, isNull } from "drizzle-orm";
import type { Actor } from "../../shared/auth";
import { type DbExecutor, db } from "../../shared/db/client";
import { tickets } from "../../shared/db/schema";
import { DomainError, notFoundError } from "../../shared/errors";
import { emitDomainEvent } from "../../shared/events";
import type { RequestMeta } from "../../shared/http";
import { type RecordAuditInput, recordAudit } from "../audit/service";
import { type NotificationInsertRow, notifyUsers } from "../notifications/service";
import { findDivisionHeadUserIds } from "../users/service";
import { isTicketVisibleToActor } from "./query";
import { drizzleTicketsRepository } from "./repository";
import { evaluateTicketTransition } from "./state-machine";

export interface TicketConfirmRepository {
  runInTransaction<T>(fn: (tx: DbExecutor) => Promise<T>): Promise<T>;
  findTicketDtoById(id: string, executor?: DbExecutor): Promise<TicketDto | null>;
  conditionalConfirm(
    id: string,
    completed: boolean,
    now: Date,
    executor?: DbExecutor,
  ): Promise<boolean>;
}

export interface TicketConfirmServiceDeps {
  repository: TicketConfirmRepository;
  findDivisionHeadUserIds: (divisionId: string, tx?: DbExecutor) => Promise<string[]>;
  notifyUsers: (rows: readonly NotificationInsertRow[], tx?: DbExecutor) => Promise<void>;
  recordAudit: (input: RecordAuditInput, tx?: DbExecutor) => Promise<void>;
  emitStatusChanged: (payload: {
    ticketId: string;
    from: TicketStatus;
    to: TicketStatus;
  }) => Promise<void>;
  now: () => Date;
}

export interface TicketConfirmService {
  confirmTicket(
    actor: Actor,
    ticketId: string,
    completed: boolean,
    meta: RequestMeta,
  ): Promise<TicketDto>;
}

export const drizzleTicketConfirmRepository: TicketConfirmRepository = {
  runInTransaction(fn) {
    return db.transaction((tx) => fn(tx));
  },

  findTicketDtoById(id, executor = db) {
    return drizzleTicketsRepository.findTicketDtoById(id, executor);
  },

  async conditionalConfirm(id, completed, now, executor = db) {
    const values = completed
      ? { status: "Done" as const, doneAt: now, updatedAt: now }
      : { status: "In Progress" as const, fixedAt: null, updatedAt: now };
    const rows = await executor
      .update(tickets)
      .set(values)
      .where(and(eq(tickets.id, id), eq(tickets.status, "Fixed"), isNull(tickets.deletedAt)))
      .returning({ id: tickets.id });
    return rows.length > 0;
  },
};

function buildConfirmNotifications(
  ticket: TicketDto,
  completed: boolean,
  headIds: readonly string[],
): NotificationInsertRow[] {
  const recipients = new Set<string>(headIds);
  if (ticket.assignee) recipients.add(ticket.assignee.id);
  recipients.delete(ticket.createdBy.id);

  const title = completed
    ? `Tiket ${ticket.code} telah dikonfirmasi selesai (Done)`
    : `Tiket ${ticket.code} dikembalikan ke In Progress`;

  return [...recipients].map((userId) => ({
    userId,
    ticketId: ticket.id,
    type: completed ? "ticket_done" : "ticket_reopened",
    title,
    body: ticket.title,
  }));
}

export function createTicketConfirmService(deps: TicketConfirmServiceDeps): TicketConfirmService {
  return {
    async confirmTicket(actor, ticketId, completed, meta) {
      const ticket = await deps.repository.findTicketDtoById(ticketId);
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

      const decision = evaluateTicketTransition(
        actor,
        {
          status: ticket.status,
          destinationDivisionId: ticket.destinationDivision.id,
          createdById: ticket.createdBy.id,
          assigneeId: ticket.assignee?.id ?? null,
        },
        completed ? "confirm_done" : "confirm_reopen",
      );

      await deps.repository.runInTransaction(async (tx) => {
        const updated = await deps.repository.conditionalConfirm(
          ticketId,
          completed,
          deps.now(),
          tx,
        );
        if (!updated) {
          throw new DomainError(ERROR_CODES.CONFLICT, 409, "Status tiket telah berubah.");
        }

        const headIds = await deps.findDivisionHeadUserIds(ticket.destinationDivision.id, tx);
        const notifications = buildConfirmNotifications(ticket, completed, headIds);
        if (notifications.length > 0) {
          await deps.notifyUsers(notifications, tx);
        }

        await deps.recordAudit(
          {
            actorUserId: actor.userId,
            action: "ticket.status_changed",
            entityType: "ticket",
            entityId: ticketId,
            metadata: { from: decision.from, to: decision.to, completed },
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

export const ticketConfirmService = createTicketConfirmService({
  repository: drizzleTicketConfirmRepository,
  findDivisionHeadUserIds,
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
