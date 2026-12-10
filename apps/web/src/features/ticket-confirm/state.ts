import { createMutation, createQuery, useQueryClient } from "@tanstack/solid-query";
import { createEffect, createMemo, createSignal, on } from "solid-js";
import { getSession } from "../../lib/session";
import type { TicketDetail } from "../ticket-detail/api";
import { canAct } from "./access";
import { confirmTicket } from "./api";

async function refreshTicket(cache: ReturnType<typeof useQueryClient>, ticket: TicketDetail) {
  cache.setQueryData<TicketDetail>(["ticket-detail", ticket.id], (current) => ({
    ...current,
    ...ticket,
  }));
  await Promise.all(
    [["tickets"], ["dashboard"], ["notifications"], ["ticket-priority", ticket.id]].map(
      (queryKey) => cache.invalidateQueries({ queryKey }),
    ),
  );
}
export function useAction(props: { ticket: TicketDetail }) {
  const actor = createQuery(() => ({ queryKey: ["session"], queryFn: getSession }));
  const cache = useQueryClient();
  const id = createMemo(() => props.ticket.id);
  const [open, setOpen] = createSignal(false);
  const [notice, setNotice] = createSignal("");
  const allowed = () => canAct(actor.data, props.ticket);
  const eligible = () => allowed() && props.ticket.status === "Fixed";
  const mutation = createMutation(() => ({
    mutationFn: (input: { id: string; completed: boolean }) =>
      confirmTicket(input.id, input.completed),
    onSuccess: async (ticket, input) => {
      const refreshed = refreshTicket(cache, ticket);
      if (id() !== ticket.id) {
        await refreshed;
        return;
      }
      setOpen(false);
      setNotice(input.completed ? "Ticket resolved" : "Ticket back to In Progress");
      await refreshed;
    },
  }));
  createEffect(
    on(
      id,
      () => {
        setOpen(false);
        setNotice("");
        mutation.reset();
      },
      { defer: true },
    ),
  );
  const submit = (completed = true) => {
    if (eligible() && !mutation.isPending) mutation.mutate({ id: props.ticket.id, completed });
  };
  function close() {
    if (!mutation.isPending) {
      setOpen(false);
      mutation.reset();
    }
  }
  return { allowed, eligible, open, setOpen, notice, setNotice, mutation, submit, close };
}
