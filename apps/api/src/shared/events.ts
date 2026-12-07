export type DomainEventType =
  | "ticket.created"
  | "ticket.status_changed"
  | "ticket.comment_added"
  | "ticket.assigned"
  | "auth.login_succeeded"
  | "auth.login_failed"
  | "auth.logged_out"
  | "auth.password_reset"
  | "role.permissions_changed";

export interface DomainEvent {
  type: DomainEventType;
  payload: unknown;
  occurredAt: Date;
}

type EventHandler = (event: DomainEvent) => void | Promise<void>;

const handlers = new Map<DomainEventType, EventHandler[]>();

export function onDomainEvent(type: DomainEventType, handler: EventHandler): () => void {
  const current = handlers.get(type) ?? [];
  handlers.set(type, [...current, handler]);
  return () => {
    handlers.set(
      type,
      (handlers.get(type) ?? []).filter((item) => item !== handler),
    );
  };
}

export async function emitDomainEvent(event: DomainEvent): Promise<void> {
  const current = handlers.get(event.type) ?? [];
  await Promise.all(current.map((handler) => handler(event)));
}
