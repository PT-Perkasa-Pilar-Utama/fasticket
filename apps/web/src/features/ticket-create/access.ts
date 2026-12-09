import { TICKET_CREATOR_ROLES, TICKET_DETAIL_ROLES } from "@fasticket/shared";
import type { Actor } from "../../lib/session";

export function canCreateTicket(actor?: Actor): boolean {
  return Boolean(
    actor &&
      TICKET_CREATOR_ROLES.some((role) => role === actor.role.name) &&
      actor.permissions.includes("ticket.create"),
  );
}

export function canViewTicketDetail(actor?: Actor): boolean {
  return Boolean(
    actor &&
      TICKET_DETAIL_ROLES.some((role) => role === actor.role.name) &&
      actor.permissions.includes("ticket.read"),
  );
}
