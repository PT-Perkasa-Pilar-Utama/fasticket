import { createMutation, createQuery, useQueryClient } from "@tanstack/solid-query";
import { createEffect, createMemo, createSignal, on } from "solid-js";
import { getSession } from "../../lib/session";
import type { TicketDetail } from "../ticket-detail/api";
import { canAct } from "../ticket-fixed/access";
import { markPending, resumeTicket } from "./api";
import { EMPTY_FORM, type PendingErrors, type PendingInput, parsePending } from "./rules";

export function useAction(props: { ticket: TicketDetail }) {
  const actor = createQuery(() => ({ queryKey: ["session"], queryFn: getSession }));
  const cache = useQueryClient();
  const id = createMemo(() => props.ticket.id);
  const [open, setOpen] = createSignal(false);
  const [notice, setNotice] = createSignal("");
  const [form, setForm] = createSignal(EMPTY_FORM);
  const [errors, setErrors] = createSignal<PendingErrors>({});

  async function done(ticket: TicketDetail, text: string) {
    cache.setQueryData<TicketDetail>(["ticket-detail", ticket.id], (current) => ({
      ...current,
      ...ticket,
    }));
    if (id() === ticket.id) {
      setOpen(false);
      setNotice(text);
    }
    await Promise.all(
      [["tickets"], ["dashboard"], ["notifications"], ["ticket-priority", ticket.id]].map(
        (queryKey) => cache.invalidateQueries({ queryKey }),
      ),
    );
  }

  const pause = createMutation(() => ({
    mutationFn: (value: { id: string; input: PendingInput }) => markPending(value.id, value.input),
    onSuccess: (ticket) => done(ticket, "Ticket pending"),
  }));
  const resume = createMutation(() => ({
    mutationFn: (ticketId: string) => resumeTicket(ticketId),
    onSuccess: (ticket) => done(ticket, "Ticket resumed"),
  }));

  const allowed = () => canAct(actor.data, props.ticket);
  const canPause = () => allowed() && props.ticket.status === "In Progress";
  const canResume = () => allowed() && props.ticket.status === "Pending";
  const busy = () => pause.isPending || resume.isPending;

  createEffect(
    on(
      id,
      () => {
        setOpen(false);
        setNotice("");
        pause.reset();
        resume.reset();
      },
      { defer: true },
    ),
  );

  function openForm() {
    setForm(EMPTY_FORM);
    setErrors({});
    pause.reset();
    resume.reset();
    setOpen(true);
  }
  function close() {
    if (!pause.isPending) setOpen(false);
  }
  function submit() {
    if (!canPause() || busy()) return;
    const parsed = parsePending(form());
    setErrors(parsed.errors);
    if (parsed.input) pause.mutate({ id: props.ticket.id, input: parsed.input });
  }
  function resumeWork() {
    if (canResume() && !busy()) resume.mutate(props.ticket.id);
  }

  return {
    allowed,
    canPause,
    canResume,
    busy,
    open,
    openForm,
    close,
    form,
    setForm,
    errors,
    submit,
    resumeWork,
    pause,
    resume,
    notice,
    setNotice,
  };
}
