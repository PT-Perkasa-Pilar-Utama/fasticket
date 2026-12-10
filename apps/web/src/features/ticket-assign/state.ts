import { createMutation, createQuery, useQueryClient } from "@tanstack/solid-query";
import { createSignal } from "solid-js";
import { getSession } from "../../lib/session";
import type { TicketDetail } from "../ticket-detail/api";
import { assignTicket, listAgents } from "./api";
import { canAssign, isAssignable } from "./rules";

// [COPY-TBD Q-NN] the BA text defines no success message for AC-13.01
const ASSIGNED_NOTICE = "Member was Assigned";

export interface AssignProps {
  ticket: TicketDetail;
  onChanged: () => void;
  embedded?: boolean;
}
export function useAssign(props: AssignProps) {
  const actor = createQuery(() => ({ queryKey: ["session"], queryFn: getSession }));
  const cache = useQueryClient();
  const [notice, setNotice] = createSignal("");
  const [draft, setDraft] = createSignal<{ id: string; agentId: string }>();
  const canEdit = () => canAssign(actor.data, props.ticket);
  const agents = createQuery(() => ({
    queryKey: ["ticket-assign", "agents", props.ticket.destinationDivision.id],
    queryFn: () => listAgents(props.ticket.destinationDivision.id),
    enabled: canEdit(),
    retry: false,
  }));
  const value = () =>
    (draft()?.id === props.ticket.id ? draft()?.agentId : undefined) ??
    props.ticket.assignee?.id ??
    "";
  const mutation = createMutation(() => ({
    mutationFn: (input: { id: string; assigneeId: string }) =>
      assignTicket(input.id, input.assigneeId),
    onSuccess: async (ticket) => {
      cache.setQueryData<TicketDetail>(["ticket-detail", ticket.id], (current) =>
        current ? { ...current, ...ticket } : ticket,
      );
      setDraft(undefined);
      await Promise.all([
        cache.invalidateQueries({ queryKey: ["tickets"] }),
        cache.invalidateQueries({ queryKey: ["dashboard"] }),
      ]);
      setNotice(ASSIGNED_NOTICE);
      props.onChanged();
    },
  }));
  const disabled = () => !isAssignable(props.ticket.status) || mutation.isPending;
  const submittable = () =>
    canEdit() && !disabled() && value() !== "" && value() !== props.ticket.assignee?.id;
  return {
    agents,
    value,
    setValue: (agentId: string) => setDraft({ id: props.ticket.id, agentId }),
    notice,
    setNotice,
    canEdit,
    mutation,
    disabled,
    submittable,
    save: () => mutation.mutate({ id: props.ticket.id, assigneeId: value() }),
  };
}
export type AssignModel = ReturnType<typeof useAssign>;
