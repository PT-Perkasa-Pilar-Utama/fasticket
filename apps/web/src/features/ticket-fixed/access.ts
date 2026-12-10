import { ROLES } from "@fasticket/shared";
import type { Actor } from "../../lib/session";
import type { TicketDetail } from "../ticket-detail/api";

const [ADMIN, , AGENT, HEAD_OF_DIVISION] = ROLES;
export function canAct(actor: Actor | undefined, ticket: TicketDetail): boolean {
  return Boolean(
    actor?.permissions.includes("ticket.update") &&
      (actor.role.name === ADMIN ||
        (actor.role.name === HEAD_OF_DIVISION &&
          actor.division.id === ticket.destinationDivision.id) ||
        (actor.role.name === AGENT && actor.id === ticket.assignee?.id)),
  );
}
