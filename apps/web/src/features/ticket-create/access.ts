import { TICKET_CREATOR_ROLES } from "@fasticket/shared";
import type { Actor } from "../../lib/session";

export function canCreateTicket(actor?: Actor): boolean {
  return Boolean(
    actor &&
      TICKET_CREATOR_ROLES.some((role) => role === actor.role.name) &&
      actor.permissions.includes("ticket.create"),
  );
}
