import type { TicketDto } from "@fasticket/shared";
import { and, eq, isNull } from "drizzle-orm";
import type { Actor } from "../../shared/auth";
import { type DbExecutor, db } from "../../shared/db/client";
import { tickets } from "../../shared/db/schema";
import { forbiddenError, notFoundError } from "../../shared/errors";
import type { RequestMeta } from "../../shared/http";
import { type RecordAuditInput, recordAudit } from "../audit/service";
import { drizzleTicketsRepository } from "./repository";

export interface TicketDeleteRepository {
  runInTransaction<T>(fn: (tx: DbExecutor) => Promise<T>): Promise<T>;
  findTicketDtoById(id: string, executor?: DbExecutor): Promise<TicketDto | null>;
  softDeleteTicket(id: string, deletedAt: Date, executor?: DbExecutor): Promise<boolean>;
}

export interface TicketDeleteServiceDeps {
  repository: TicketDeleteRepository;
  recordAudit: (input: RecordAuditInput, tx?: DbExecutor) => Promise<void>;
  now: () => Date;
}

export interface TicketDeleteService {
  deleteTicket(actor: Actor, id: string, meta: RequestMeta): Promise<void>;
}

export const drizzleTicketDeleteRepository: TicketDeleteRepository = {
  runInTransaction(fn) {
    return db.transaction((tx) => fn(tx));
  },

  findTicketDtoById(id, executor = db) {
    return drizzleTicketsRepository.findTicketDtoById(id, executor);
  },

  async softDeleteTicket(id, deletedAt, executor = db) {
    const rows = await executor
      .update(tickets)
      .set({ deletedAt, updatedAt: deletedAt })
      .where(and(eq(tickets.id, id), isNull(tickets.deletedAt)))
      .returning({ id: tickets.id });
    return rows.length > 0;
  },
};

export function createTicketDeleteService(deps: TicketDeleteServiceDeps): TicketDeleteService {
  return {
    async deleteTicket(actor, id, meta) {
      if (actor.roleName !== "Admin") {
        throw forbiddenError("Hanya Admin yang dapat menghapus tiket.");
      }

      const ticket = await deps.repository.findTicketDtoById(id);
      if (!ticket) throw notFoundError("Tiket tidak ditemukan.");

      const deletedAt = deps.now();
      await deps.repository.runInTransaction(async (tx) => {
        const deleted = await deps.repository.softDeleteTicket(id, deletedAt, tx);
        if (!deleted) throw notFoundError("Tiket tidak ditemukan.");
        await deps.recordAudit(
          {
            actorUserId: actor.userId,
            action: "ticket.deleted",
            entityType: "ticket",
            entityId: id,
            metadata: { ticketCode: ticket.code },
            ipAddress: meta.ipAddress,
            userAgent: meta.userAgent,
          },
          tx,
        );
      });
    },
  };
}

export const ticketDeleteService: TicketDeleteService = createTicketDeleteService({
  repository: drizzleTicketDeleteRepository,
  recordAudit,
  now: () => new Date(),
});
