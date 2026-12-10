import type { Actor } from "../../lib/session";
import type { TicketDetail } from "../ticket-detail/api";

export function canComment(
  actor: Actor | undefined,
  ticket: Pick<TicketDetail, "createdBy">,
): boolean {
  return Boolean(
    actor &&
      (actor.permissions.includes("ticket.update") ||
        (actor.permissions.includes("ticket.read") && actor.id === ticket.createdBy.id)),
  );
}
