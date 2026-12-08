import { Value } from "@sinclair/typebox/value";
import { createForm } from "@tanstack/solid-form";
import { type Accessor, createSignal, For } from "solid-js";
import { Field, FormFooter, Modal, Notice } from "../../components/ui";
import { message } from "../../lib/client";
import { type Project, ProjectInput, saveProject } from "./api";

type Props = { project?: Project; onClose: () => void; onSaved: (text: string) => void };
type Values = { name: string; startDate: string; endDate: string };
type Controls = {
  error: (text: string) => void;
  busy: (value: boolean) => void;
  reset: () => void;
};
async function persist(value: Values, props: Props, c: Controls) {
  c.error("");
  const input = { ...value, name: value.name.trim(), endDate: value.endDate || null };
  if (!Value.Check(ProjectInput, input)) {
    c.error("Project Name and Start Date are Required");
    return;
  }
  if (input.endDate && input.endDate <= input.startDate) {
    c.error("Select End Date After Start Date");
    c.reset();
    return;
  }
  c.busy(true);
  try {
    await saveProject(input, props.project?.id);
    props.onSaved(props.project ? "Project was Updated" : "New Project Added");
  } catch (e) {
    c.error(message(e));
  } finally {
    c.busy(false);
  }
}
function useProjectForm(props: Props) {
  const [error, setError] = createSignal("");
  const [busy, setBusy] = createSignal(false);
  const form = createForm(() => ({
    defaultValues: {
      name: props.project?.name ?? "",
      startDate: props.project?.startDate ?? "",
      endDate: props.project?.endDate ?? "",
    },
    onSubmit: ({ value }) =>
      persist(value, props, {
        error: setError,
        busy: setBusy,
        reset: () => form.setFieldValue("endDate", ""),
      }),
  }));
  return { form, error, busy };
}
type Model = ReturnType<typeof useProjectForm>;
function ProjectInputField(props: {
  field: Accessor<{ state: { value: string }; handleChange: (v: string) => void }>;
  name: string;
  label: string;
  required: boolean;
}) {
  return (
    <Field label={props.label} required={props.required}>
      <input
        type={props.name === "name" ? "text" : "date"}
        value={props.field().state.value}
        placeholder={props.name === "name" ? "Input project name" : undefined}
        onInput={(e) => props.field().handleChange(e.currentTarget.value)}
      />
    </Field>
  );
}
function ProjectFields(props: { model: Model }) {
  const form = props.model.form;
  return (
    <div class="modal-body">
      <Notice text={props.model.error()} error />
      <form.Field name="name">
        {(field) => <ProjectInputField field={field} name="name" label="Project Name" required />}
      </form.Field>
      <div class="form-grid">
        <For each={["startDate", "endDate"] as const}>
          {(name) => (
            <form.Field name={name}>
              {(field) => (
                <ProjectInputField
                  field={field}
                  name={name}
                  label={name === "startDate" ? "Start Date" : "End Date"}
                  required={name === "startDate"}
                />
              )}
            </form.Field>
          )}
        </For>
      </div>
    </div>
  );
}
export function ProjectForm(props: Props) {
  const m = useProjectForm(props);
  return (
    <Modal
      title={props.project ? "Edit Project" : "Add Project"}
      subtitle="Please fill information to add project"
      onClose={props.onClose}
    >
      <form
        noValidate
        onSubmit={(e) => {
          e.preventDefault();
          void m.form.handleSubmit();
        }}
      >
        <ProjectFields model={m} />
        <FormFooter
          busy={m.busy()}
          onCancel={props.onClose}
          submit={props.project ? "Update" : "Create"}
        />
      </form>
    </Modal>
  );
}
