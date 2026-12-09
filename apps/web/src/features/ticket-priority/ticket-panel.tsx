import { TICKET_PRIORITIES, type TicketPriority } from "@fasticket/shared";
import { For, Show } from "solid-js";
import { Toast } from "../../components/feedback";
import { Field, Notice } from "../../components/ui";
import { message } from "../../lib/client";
import { type PriorityModel, type PriorityProps, usePriority } from "./state";
import "./priority.css";

function PriorityForm(props: { model: PriorityModel }) {
  const m = props.model;
  return (
    <form
      onSubmit={(event) => {
        event.preventDefault();
        if (m.canEdit() && !m.disabled()) m.mutation.mutate();
      }}
    >
      <Field label="Priority">
        <select
          value={m.value()}
          disabled={m.disabled()}
          onChange={(event) => m.setValue(event.currentTarget.value as TicketPriority)}
        >
          <For each={TICKET_PRIORITIES}>
            {(priority) => <option value={priority}>{priority}</option>}
          </For>
        </select>
      </Field>
      <Notice text={m.mutation.isError ? message(m.mutation.error) : ""} error />
      <button type="submit" class="primary" disabled={m.disabled()}>
        {m.mutation.isPending ? "Menyimpan..." : "Setup Priority"}
      </button>
    </form>
  );
}
export default function PriorityPanel(props: PriorityProps) {
  const model = usePriority(props);
  return (
    <Show when={model.canEdit() || !props.embedded}>
      <section class="priority-panel">
        <h2>{model.canEdit() ? "Assign Member" : "Ticket Priority"}</h2>
        <Toast text={model.notice()} onDismiss={() => model.setNotice("")} />
        <Show when={model.canEdit()} fallback={<p>{props.ticket.priority}</p>}>
          <PriorityForm model={model} />
        </Show>
      </section>
    </Show>
  );
}
