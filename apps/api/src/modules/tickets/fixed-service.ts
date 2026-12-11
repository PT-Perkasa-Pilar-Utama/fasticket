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
import { isTicketVisibleToActor } from "./query";
import { drizzleTicketsRepository } from "./repository";
import { evaluateTicketTransition } from "./state-machine";

export interface TicketFixedRepository {
  runInTransaction<T>(fn: (tx: DbExecutor) => Promise<T>): Promise<T>;
  findTicketDtoById(id: string, executor?: DbExecutor): Promise<TicketDto | null>;
  conditionalMarkFixed(id: string, now: Date, executor?: DbExecutor): Promise<boolean>;
}

export interface TicketFixedServiceDeps {
  repository: TicketFixedRepository;
  notifyUsers: (rows: readonly NotificationInsertRow[], tx?: DbExecutor) => Promise<void>;
  recordAudit: (input: RecordAuditInput, tx?: DbExecutor) => Promise<void>;
  emitStatusChanged: (payload: {
    ticketId: string;
    from: TicketStatus;
    to: TicketStatus;
  }) => Promise<void>;
  now: () => Date;
}

export interface TicketFixedService {
  markFixed(actor: Actor, ticketId: string, meta: RequestMeta): Promise<TicketDto>;
}

export const drizzleTicketFixedRepository: TicketFixedRepository = {
  runInTransaction(fn) {
    return db.transaction((tx) => fn(tx));
  },

  findTicketDtoById(id, executor = db) {
    return drizzleTicketsRepository.findTicketDtoById(id, executor);
  },

  async conditionalMarkFixed(id, now, executor = db) {
    const rows = await executor
      .update(tickets)
      .set({ status: "Fixed", fixedAt: now, updatedAt: now })
      .where(and(eq(tickets.id, id), eq(tickets.status, "In Progress"), isNull(tickets.deletedAt)))
      .returning({ id: tickets.id });
    return rows.length > 0;
  },
};

export function createTicketFixedService(deps: TicketFixedServiceDeps): TicketFixedService {
  return {
    async markFixed(actor, ticketId, meta) {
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
        "fixed",
      );

      await deps.repository.runInTransaction(async (tx) => {
        const updated = await deps.repository.conditionalMarkFixed(ticketId, deps.now(), tx);
        if (!updated) {
          throw new DomainError(ERROR_CODES.CONFLICT, 409, "Status tiket telah berubah.");
        }

        await deps.notifyUsers(
          [
            {
              userId: ticket.createdBy.id,
              ticketId: ticket.id,
              type: "ticket_fixed",
              title: `Tiket ${ticket.code} telah diperbaiki (Fixed)`,
              body: ticket.title,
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

export const ticketFixedService = createTicketFixedService({
  repository: drizzleTicketFixedRepository,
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
