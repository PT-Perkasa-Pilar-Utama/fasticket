import type { Actor } from "../../lib/session";

export function canComment(actor: Actor | undefined): boolean {
  return Boolean(actor?.permissions.includes("ticket.update"));
}
