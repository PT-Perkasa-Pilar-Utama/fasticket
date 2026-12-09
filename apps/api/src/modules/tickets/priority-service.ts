import { ERROR_CODES, type TicketDto, type TicketPriority } from "@fasticket/shared";
import { and, eq, isNull, ne } from "drizzle-orm";
import type { Actor } from "../../shared/auth";
import { type DbExecutor, db } from "../../shared/db/client";
import { tickets } from "../../shared/db/schema";
import { DomainError, forbiddenError, notFoundError } from "../../shared/errors";
import type { RequestMeta } from "../../shared/http";
import { type RecordAuditInput, recordAudit } from "../audit/service";
import { isTicketVisibleToActor } from "./query";
import { drizzleTicketsRepository } from "./repository";

export interface TicketPriorityRepository {
  runInTransaction<T>(fn: (tx: DbExecutor) => Promise<T>): Promise<T>;
  findTicketDtoById(id: string, executor?: DbExecutor): Promise<TicketDto | null>;
  updatePriorityIfNotDone(
    id: string,
    priority: TicketPriority,
    updatedAt: Date,
    executor?: DbExecutor,
  ): Promise<boolean>;
}

export interface TicketPriorityServiceDeps {
  repository: TicketPriorityRepository;
  recordAudit: (input: RecordAuditInput, tx?: DbExecutor) => Promise<void>;
  now: () => Date;
}

export interface TicketPriorityService {
  setPriority(
    actor: Actor,
    ticketId: string,
    priority: TicketPriority,
    meta: RequestMeta,
  ): Promise<TicketDto>;
}

export const drizzleTicketPriorityRepository: TicketPriorityRepository = {
  runInTransaction(fn) {
    return db.transaction((tx) => fn(tx));
  },

  findTicketDtoById(id, executor = db) {
    return drizzleTicketsRepository.findTicketDtoById(id, executor);
  },

  async updatePriorityIfNotDone(id, priority, updatedAt, executor = db) {
    const rows = await executor
      .update(tickets)
      .set({ priority, updatedAt })
      .where(and(eq(tickets.id, id), ne(tickets.status, "Done"), isNull(tickets.deletedAt)))
      .returning({ id: tickets.id });
    return rows.length > 0;
  },
};

function canSetPriority(actor: Actor, destinationDivisionId: string): boolean {
  if (actor.roleName === "Admin") return true;
  return actor.roleName === "Head of Division" && actor.divisionId === destinationDivisionId;
}

export function createTicketPriorityService(
  deps: TicketPriorityServiceDeps,
): TicketPriorityService {
  return {
    async setPriority(actor, ticketId, priority, meta) {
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

      if (!canSetPriority(actor, ticket.destinationDivision.id)) {
        throw forbiddenError(
          "Hanya Head of Division tujuan atau Admin yang dapat mengatur prioritas.",
        );
      }

      if (ticket.status === "Done") {
        throw new DomainError(
          ERROR_CODES.INVALID_TRANSITION,
          422,
          "Prioritas tiket yang sudah Done tidak dapat diubah.",
        );
      }

      await deps.repository.runInTransaction(async (tx) => {
        const updated = await deps.repository.updatePriorityIfNotDone(
          ticketId,
          priority,
          deps.now(),
          tx,
        );
        if (!updated) {
          throw new DomainError(
            ERROR_CODES.INVALID_TRANSITION,
            422,
            "Prioritas tiket yang sudah Done tidak dapat diubah.",
          );
        }
        await deps.recordAudit(
          {
            actorUserId: actor.userId,
            action: "ticket.priority_changed",
            entityType: "ticket",
            entityId: ticketId,
            metadata: { from: ticket.priority, to: priority },
            ipAddress: meta.ipAddress,
            userAgent: meta.userAgent,
          },
          tx,
        );
      });

      const refreshed = await deps.repository.findTicketDtoById(ticketId);
      if (!refreshed) throw notFoundError("Tiket tidak ditemukan.");
      return refreshed;
    },
  };
}

export const ticketPriorityService: TicketPriorityService = createTicketPriorityService({
  repository: drizzleTicketPriorityRepository,
  recordAudit,
  now: () => new Date(),
});
