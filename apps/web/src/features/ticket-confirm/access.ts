import { ROLES } from "@fasticket/shared";
import type { Actor } from "../../lib/session";
import type { TicketDetail } from "../ticket-detail/api";

const [ADMIN, , AGENT, HEAD_OF_DIVISION] = ROLES;
export function canAct(actor: Actor | undefined, ticket: TicketDetail): boolean {
  return Boolean(actor?.permissions.includes("ticket.read") && actor.id === ticket.createdBy.id);
}
