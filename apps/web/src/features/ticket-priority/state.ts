import type { TicketPriority } from "@fasticket/shared";
import { createMutation, createQuery, useQueryClient } from "@tanstack/solid-query";
import { createEffect, createSignal } from "solid-js";
import { getSession } from "../../lib/session";
import { type PriorityTicket, setPriority } from "./api";
export interface PriorityProps {
  ticket: PriorityTicket;
  onChanged: () => void;
  embedded?: boolean;
}
export function usePriority(props: PriorityProps) {
  const actor = createQuery(() => ({ queryKey: ["session"], queryFn: getSession }));
  const cache = useQueryClient();
  const [value, setValue] = createSignal<TicketPriority>(props.ticket.priority);
  const [notice, setNotice] = createSignal("");
  createEffect(() => setValue(props.ticket.priority));
  const canEdit = () =>
    actor.data?.permissions.includes("ticket.set_priority") &&
    (actor.data.role.name === "Admin" ||
      (actor.data.role.name === "Head of Division" &&
        actor.data.division.id === props.ticket.destinationDivision.id));
  const mutation = createMutation(() => ({
    mutationFn: () => setPriority(props.ticket.id, value()),
    onSuccess: async (ticket) => {
      cache.setQueryData(["ticket-detail", props.ticket.id], ticket);
      await Promise.all([
        cache.invalidateQueries({ queryKey: ["tickets"] }),
        cache.invalidateQueries({ queryKey: ["dashboard"] }),
      ]);
      setNotice("Priority was Updated");
      props.onChanged();
    },
  }));
  const disabled = () => props.ticket.status === "Done" || mutation.isPending;
  return { value, setValue, notice, setNotice, canEdit, mutation, disabled };
}
export type PriorityModel = ReturnType<typeof usePriority>;
