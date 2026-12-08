import { Value } from "@sinclair/typebox/value";
import { createForm } from "@tanstack/solid-form";
import { createSignal } from "solid-js";
import { Field, FormFooter, Modal, Notice } from "../../components/ui";
import { message } from "../../lib/client";
import { type Project, ProjectInput, saveProject } from "./api";

function invalidDate(input: { endDate: string | null; startDate: string }): boolean {
  return Boolean(input.endDate && input.endDate <= input.startDate);
}
export function ProjectForm(props: {
  project?: Project;
  onClose: () => void;
  onSaved: (text: string) => void;
}) {
  const [error, setError] = createSignal("");
  const [busy, setBusy] = createSignal(false);
  async function submit({
    value,
  }: {
    value: { name: string; startDate: string; endDate: string };
  }) {
    setError("");
    const input = { ...value, name: value.name.trim(), endDate: value.endDate || null };
    if (!Value.Check(ProjectInput, input)) {
      setError("Project Name and Start Date are Required");
      return;
    }
    if (invalidDate(input)) {
      setError("Select End Date After Start Date");
      form.setFieldValue("endDate", "");
      return;
    }
    setBusy(true);
    try {
      await saveProject(input, props.project?.id);
      props.onSaved(props.project ? "Project was Updated" : "New Project Added");
    } catch (e) {
      setError(message(e));
    } finally {
      setBusy(false);
    }
  }
  const form = createForm(() => ({
    defaultValues: {
      name: props.project?.name ?? "",
      startDate: props.project?.startDate ?? "",
      endDate: props.project?.endDate ?? "",
    },
    onSubmit: submit,
  }));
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
          void form.handleSubmit();
        }}
      >
        <div class="modal-body">
          <Notice text={error()} error />
          <form.Field name="name">
            {(field) => (
              <Field label="Project Name" required>
                <input
                  value={field().state.value}
                  placeholder="Input project name"
                  onInput={(e) => field().handleChange(e.currentTarget.value)}
                />
              </Field>
            )}
          </form.Field>
          <div class="form-grid">
            <form.Field name="startDate">
              {(field) => (
                <Field label="Start Date" required>
                  <input
                    type="date"
                    value={field().state.value}
                    onInput={(e) => field().handleChange(e.currentTarget.value)}
                  />
                </Field>
              )}
            </form.Field>
            <form.Field name="endDate">
              {(field) => (
                <Field label="End Date">
                  <input
                    type="date"
                    value={field().state.value}
                    onInput={(e) => field().handleChange(e.currentTarget.value)}
                  />
                </Field>
              )}
            </form.Field>
          </div>
        </div>
        <FormFooter
          busy={busy()}
          onCancel={props.onClose}
          submit={props.project ? "Update" : "Create"}
        />
      </form>
    </Modal>
  );
}
