import { ROLES, type TicketStatus } from "@fasticket/shared";
import type { Actor } from "../../lib/session";

const [ADMIN, , , HEAD_OF_DIVISION] = ROLES;
const AGENT = ROLES.find((role) => role === "Agent");
const ASSIGNABLE_STATUSES: readonly TicketStatus[] = ["Acknowledged", "In Progress"];

export interface AgentCandidate {
  id: string;
  name: string;
  isActive: boolean;
  role: { name: string };
}

export function isAssignable(status: TicketStatus): boolean {
  return ASSIGNABLE_STATUSES.includes(status);
}

export function canAssign(
  actor: Actor | undefined,
  ticket: { destinationDivision: { id: string } },
): boolean {
  return Boolean(
    actor?.permissions.includes("ticket.assign_member") &&
      (actor.role.name === ADMIN ||
        (actor.role.name === HEAD_OF_DIVISION &&
          actor.division.id === ticket.destinationDivision.id)),
  );
}

export function pickAgents(users: readonly AgentCandidate[]): { id: string; name: string }[] {
  return users
    .filter((user) => user.isActive && user.role.name === AGENT)
    .map((user) => ({ id: user.id, name: user.name }))
    .sort((left, right) => left.name.localeCompare(right.name));
}
