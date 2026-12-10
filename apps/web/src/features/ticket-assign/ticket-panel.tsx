import { Show } from "solid-js";
import { Toast } from "../../components/feedback";
import { Options } from "../../components/options";
import { Field, Notice } from "../../components/ui";
import { message } from "../../lib/client";
import { type AssignModel, type AssignProps, useAssign } from "./state";
import "./assign.css";

function AssignForm(props: { model: AssignModel }) {
  const m = props.model;
  return (
    <form
      onSubmit={(event) => {
        event.preventDefault();
        if (m.submittable()) m.save();
      }}
    >
      <Field label="Assign Member">
        <select
          value={m.value()}
          disabled={m.disabled()}
          onChange={(event) => m.setValue(event.currentTarget.value)}
        >
          <Options items={m.agents.data} placeholder="Select member" value={m.value()} />
        </select>
      </Field>
      <Notice text={m.agents.isError ? "Daftar member gagal dimuat." : ""} error />
      <Notice text={m.mutation.isError ? message(m.mutation.error) : ""} error />
      <button type="submit" class="primary" disabled={!m.submittable()}>
        {m.mutation.isPending ? "Menyimpan..." : "Assign Member"}
      </button>
      <p class="assign-hint">
        Once you assigned member and clicked “Assign Member” button, the ticket status will update
        to “In progress”
      </p>
    </form>
  );
}
export default function AssignPanel(props: AssignProps) {
  const model = useAssign(props);
  return (
    <Show when={model.canEdit()}>
      <section class="assign-panel">
        <h2>Assign Member</h2>
        <Toast text={model.notice()} onDismiss={() => model.setNotice("")} />
        <AssignForm model={model} />
      </section>
    </Show>
  );
}
