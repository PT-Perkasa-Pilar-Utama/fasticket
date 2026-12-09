import type { TicketPriority } from "@fasticket/shared";
import { createMutation, createQuery, useQueryClient } from "@tanstack/solid-query";
import { createEffect, createMemo, createSignal, on } from "solid-js";
import { getSession } from "../../lib/session";
import { canSetPriority } from "./access";
import { type PriorityTicket, setPriority } from "./api";
export interface PriorityProps {
  ticket: PriorityTicket;
  onChanged: () => void;
  embedded?: boolean;
}
function useDraft(props: PriorityProps) {
  const ticketId = createMemo(() => props.ticket.id);
  const [draft, setDraft] = createSignal<{ id: string; priority: TicketPriority }>();
  const value = () =>
    (draft()?.id === ticketId() ? draft()?.priority : undefined) ?? props.ticket.priority;
  const setValue = (priority: TicketPriority) => setDraft({ id: props.ticket.id, priority });
  createEffect(on(ticketId, () => setDraft(undefined), { defer: true }));
  return { value, setValue, reset: () => setDraft(undefined) };
}
export function usePriority(props: PriorityProps) {
  const actor = createQuery(() => ({ queryKey: ["session"], queryFn: getSession }));
  const cache = useQueryClient();
  const { value, setValue, reset } = useDraft(props);
  const [notice, setNotice] = createSignal("");
  const canEdit = () => canSetPriority(actor.data, props.ticket);
  const mutation = createMutation(() => ({
    mutationFn: (input: { id: string; priority: TicketPriority }) =>
      setPriority(input.id, input.priority),
    onSuccess: async (ticket) => {
      cache.setQueryData<PriorityTicket>(["ticket-detail", ticket.id], (current) => ({
        ...current,
        ...ticket,
      }));
      cache.setQueryData(["ticket-priority", ticket.id], ticket);
      if (props.ticket.id === ticket.id) reset();
      await Promise.all([
        cache.invalidateQueries({ queryKey: ["tickets"] }),
        cache.invalidateQueries({ queryKey: ["dashboard"] }),
      ]);
      setNotice("Priority was Updated");
      props.onChanged();
    },
  }));
  const disabled = () => props.ticket.status === "Done" || mutation.isPending;
  const save = () => mutation.mutate({ id: props.ticket.id, priority: value() });
  return { value, setValue, notice, setNotice, canEdit, mutation, disabled, save };
}
export type PriorityModel = ReturnType<typeof usePriority>;
