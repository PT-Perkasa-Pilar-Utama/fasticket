import {
  ERROR_CODES,
  TICKET_ASSIGNEE_OPTIONS_MAX,
  type TicketAssigneeOption,
  type TicketDto,
  type TicketStatus,
} from "@fasticket/shared";
import { and, eq, isNull } from "drizzle-orm";
import type { Actor } from "../../shared/auth";
import { type DbExecutor, db } from "../../shared/db/client";
import { tickets } from "../../shared/db/schema";
import { DomainError, forbiddenError, notFoundError, validationError } from "../../shared/errors";
import { emitDomainEvent } from "../../shared/events";
import type { RequestMeta } from "../../shared/http";
import { type RecordAuditInput, recordAudit } from "../audit/service";
import { type NotificationInsertRow, notifyUsers } from "../notifications/service";
import {
  type ActiveAgentRef,
  findActiveAgentInDivision,
  listActiveAgentsInDivision,
} from "../users/lookups";
import { isTicketVisibleToActor } from "./query";
import { drizzleTicketsRepository } from "./repository";
import { evaluateTicketTransition } from "./state-machine";

export interface TicketAssignRepository {
  runInTransaction<T>(fn: (tx: DbExecutor) => Promise<T>): Promise<T>;
  findTicketDtoById(id: string, executor?: DbExecutor): Promise<TicketDto | null>;
  conditionalAssign(
    id: string,
    fromStatus: TicketStatus,
    toStatus: TicketStatus,
    assigneeId: string,
    updatedAt: Date,
    executor?: DbExecutor,
  ): Promise<boolean>;
}

export interface TicketAssignServiceDeps {
  repository: TicketAssignRepository;
  findActiveAgentInDivision: (
    userId: string,
    divisionId: string,
    tx?: DbExecutor,
  ) => Promise<ActiveAgentRef | null>;
  listActiveAgentsInDivision: (
    divisionId: string,
    tx?: DbExecutor,
    limit?: number,
  ) => Promise<TicketAssigneeOption[]>;
  notifyUsers: (rows: readonly NotificationInsertRow[], tx?: DbExecutor) => Promise<void>;
  recordAudit: (input: RecordAuditInput, tx?: DbExecutor) => Promise<void>;
  emitAssigned: (payload: {
    ticketId: string;
    assigneeId: string;
    from: TicketStatus;
    to: TicketStatus;
    statusChanged: boolean;
  }) => Promise<void>;
  now: () => Date;
}

export interface TicketAssignService {
  listAssignableAgents(actor: Actor, ticketId: string): Promise<TicketAssigneeOption[]>;
  assignTicket(
    actor: Actor,
    ticketId: string,
    assigneeId: string,
    meta: RequestMeta,
  ): Promise<TicketDto>;
}

export const drizzleTicketAssignRepository: TicketAssignRepository = {
  runInTransaction(fn) {
    return db.transaction((tx) => fn(tx));
  },

  findTicketDtoById(id, executor = db) {
    return drizzleTicketsRepository.findTicketDtoById(id, executor);
  },

  async conditionalAssign(id, fromStatus, toStatus, assigneeId, updatedAt, executor = db) {
    const rows = await executor
      .update(tickets)
      .set({ assigneeId, status: toStatus, updatedAt })
      .where(and(eq(tickets.id, id), eq(tickets.status, fromStatus), isNull(tickets.deletedAt)))
      .returning({ id: tickets.id });
    return rows.length > 0;
  },
};

function buildAssignmentNotifications(
  ticket: TicketDto,
  agent: ActiveAgentRef,
): NotificationInsertRow[] {
  const rows: NotificationInsertRow[] = [
    {
      userId: agent.id,
      ticketId: ticket.id,
      type: "ticket_assigned",
      title: `Anda ditugaskan ke ${ticket.code}`,
      body: ticket.title,
    },
  ];
  if (ticket.createdBy.id !== agent.id) {
    rows.push({
      userId: ticket.createdBy.id,
      ticketId: ticket.id,
      type: "ticket_assigned",
      title: `${agent.name} has been Assigned to ${ticket.code}`,
      body: ticket.title,
    });
  }
  return rows;
}

export function createTicketAssignService(deps: TicketAssignServiceDeps): TicketAssignService {
  return {
    async listAssignableAgents(actor, ticketId) {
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

      const canAssign =
        actor.roleName === "Admin" ||
        (actor.roleName === "Head of Division" &&
          actor.divisionId === ticket.destinationDivision.id);
      if (!canAssign) {
        throw forbiddenError("Anda tidak memiliki izin untuk menugaskan tiket ini.");
      }

      return deps.listActiveAgentsInDivision(
        ticket.destinationDivision.id,
        undefined,
        TICKET_ASSIGNEE_OPTIONS_MAX,
      );
    },

    async assignTicket(actor, ticketId, assigneeId, meta) {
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
        "assign",
      );

      const assignedAgent = await deps.repository.runInTransaction(async (tx) => {
        // Lock the active agent row FOR SHARE inside the assignment transaction
        // so concurrent user archival or division/role changes serialize cleanly.
        const agent = await deps.findActiveAgentInDivision(
          assigneeId,
          ticket.destinationDivision.id,
          tx,
        );
        if (!agent) {
          throw validationError("Agent tidak ditemukan pada divisi tujuan.", [
            {
              field: "assigneeId",
              message: "Assignee harus merupakan Agent aktif pada divisi tujuan.",
            },
          ]);
        }

        const updated = await deps.repository.conditionalAssign(
          ticketId,
          decision.from,
          decision.to,
          agent.id,
          deps.now(),
          tx,
        );
        if (!updated) {
          throw new DomainError(ERROR_CODES.CONFLICT, 409, "Status tiket telah berubah.");
        }

        await deps.notifyUsers(buildAssignmentNotifications(ticket, agent), tx);

        await deps.recordAudit(
          {
            actorUserId: actor.userId,
            action: "ticket.assigned",
            entityType: "ticket",
            entityId: ticketId,
            metadata: { assigneeId: agent.id, assigneeName: agent.name },
            ipAddress: meta.ipAddress,
            userAgent: meta.userAgent,
          },
          tx,
        );

        if (!decision.isNoop) {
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
        }
        return agent;
      });

      const refreshed = await deps.repository.findTicketDtoById(ticketId);
      if (!refreshed) throw notFoundError("Tiket tidak ditemukan.");

      await deps.emitAssigned({
        ticketId,
        assigneeId: assignedAgent.id,
        from: decision.from,
        to: decision.to,
        statusChanged: !decision.isNoop,
      });

      return refreshed;
    },
  };
}

export const ticketAssignService: TicketAssignService = createTicketAssignService({
  repository: drizzleTicketAssignRepository,
  findActiveAgentInDivision,
  listActiveAgentsInDivision,
  notifyUsers,
  recordAudit,
  emitAssigned: async (payload) => {
    await emitDomainEvent({
      type: "ticket.assigned",
      payload: { ticketId: payload.ticketId, assigneeId: payload.assigneeId },
      occurredAt: new Date(),
    });
    if (payload.statusChanged) {
      await emitDomainEvent({
        type: "ticket.status_changed",
        payload: { ticketId: payload.ticketId, from: payload.from, to: payload.to },
        occurredAt: new Date(),
      });
    }
  },
  now: () => new Date(),
});
