import { canTransition, ERROR_CODES, type TicketStatus } from "@fasticket/shared";
import type { Actor } from "../../shared/auth";
import { DomainError, forbiddenError } from "../../shared/errors";

export type TicketTransitionAction =
  | "acknowledge"
  | "assign"
  | "pending"
  | "resume"
  | "fixed"
  | "confirm_done"
  | "confirm_reopen";

export interface TicketTransitionSubject {
  status: TicketStatus;
  destinationDivisionId: string;
  createdById: string;
  assigneeId: string | null;
}

export interface TransitionDecision {
  from: TicketStatus;
  to: TicketStatus;
  isNoop: boolean;
}

function isDestinationHeadOrAdmin(actor: Actor, destinationDivisionId: string): boolean {
  if (actor.roleName === "Admin") return true;
  return actor.roleName === "Head of Division" && actor.divisionId === destinationDivisionId;
}

function isHandlerOrAdmin(actor: Actor, ticket: TicketTransitionSubject): boolean {
  if (isDestinationHeadOrAdmin(actor, ticket.destinationDivisionId)) return true;
  return ticket.assigneeId !== null && ticket.assigneeId === actor.userId;
}

function resolveTargetStatus(
  action: TicketTransitionAction,
  current: TicketStatus,
): { target: TicketStatus; isIdempotentNoop: boolean } {
  if (action === "acknowledge") {
    return { target: "Acknowledged", isIdempotentNoop: current === "Acknowledged" };
  }
  if (action === "assign") {
    return { target: "In Progress", isIdempotentNoop: current === "In Progress" };
  }
  if (action === "pending") return { target: "Pending", isIdempotentNoop: false };
  if (action === "resume" || action === "confirm_reopen") {
    return { target: "In Progress", isIdempotentNoop: false };
  }
  if (action === "fixed") return { target: "Fixed", isIdempotentNoop: false };
  return { target: "Done", isIdempotentNoop: false };
}

function assertActorAllowedForAction(
  actor: Actor,
  ticket: TicketTransitionSubject,
  action: TicketTransitionAction,
): void {
  if (action === "acknowledge" || action === "assign") {
    if (!isDestinationHeadOrAdmin(actor, ticket.destinationDivisionId)) {
      throw forbiddenError(
        "Hanya Head of Division tujuan atau Admin yang dapat melakukan aksi ini.",
      );
    }
    return;
  }
  if (action === "confirm_done" || action === "confirm_reopen") {
    if (ticket.createdById !== actor.userId) {
      throw forbiddenError("Hanya pembuat tiket yang dapat mengonfirmasi penyelesaian tiket.");
    }
    return;
  }
  if (!isHandlerOrAdmin(actor, ticket)) {
    throw forbiddenError("Anda tidak berwenang mengubah status tiket ini.");
  }
}

/**
 * Single canonical state-machine guard for all ticket status transitions.
 * No code outside this function may decide a ticket status transition.
 */
export function evaluateTicketTransition(
  actor: Actor,
  ticket: TicketTransitionSubject,
  action: TicketTransitionAction,
): TransitionDecision {
  assertActorAllowedForAction(actor, ticket, action);

  const { target, isIdempotentNoop } = resolveTargetStatus(action, ticket.status);
  if (isIdempotentNoop) {
    return { from: ticket.status, to: target, isNoop: true };
  }

  if (!canTransition(ticket.status, target)) {
    throw new DomainError(
      ERROR_CODES.INVALID_TRANSITION,
      422,
      `Transisi status tiket dari ${ticket.status} ke ${target} tidak diizinkan.`,
    );
  }

  return { from: ticket.status, to: target, isNoop: false };
}
