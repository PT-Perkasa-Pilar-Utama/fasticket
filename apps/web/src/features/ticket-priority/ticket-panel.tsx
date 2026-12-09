import { TICKET_PRIORITIES } from "@fasticket/shared";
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
        if (m.canEdit() && !m.disabled()) m.save();
      }}
    >
      <Field label="Priority">
        <select
          value={m.value()}
          disabled={m.disabled()}
          onChange={(event) => {
            const priority = TICKET_PRIORITIES.find((value) => value === event.currentTarget.value);
            if (priority) m.setValue(priority);
          }}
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
        <h2>Ticket Priority</h2>
        <Toast text={model.notice()} onDismiss={() => model.setNotice("")} />
        <Show when={model.canEdit()} fallback={<p>{props.ticket.priority}</p>}>
          <PriorityForm model={model} />
        </Show>
      </section>
    </Show>
  );
}
