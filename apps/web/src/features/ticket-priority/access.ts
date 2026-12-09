import { ROLES } from "@fasticket/shared";
import type { Actor } from "../../lib/session";
import type { PriorityTicket } from "./api";

const [ADMIN, , , HEAD_OF_DIVISION] = ROLES;
export function canSetPriority(actor: Actor | undefined, ticket: PriorityTicket): boolean {
  return Boolean(
    actor?.permissions.includes("ticket.set_priority") &&
      (actor.role.name === ADMIN ||
        (actor.role.name === HEAD_OF_DIVISION &&
          actor.division.id === ticket.destinationDivision.id)),
  );
}
