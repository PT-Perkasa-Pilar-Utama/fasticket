import { createForm } from "@tanstack/solid-form";
import { createSignal } from "solid-js";
import { Field, FormFooter, Modal, Notice } from "../../components/ui";
import { message } from "../../lib/client";
import { type Division, saveDivision } from "./api";
import { nameError } from "./rules";

type Props = { division?: Division; onClose: () => void; onSaved: (text: string) => void };
type Controls = { error: (text: string) => void; busy: (value: boolean) => void };
async function persist(value: { name: string }, props: Props, c: Controls) {
  c.error("");
  const input = { name: value.name.trim() };
  const problem = nameError(input.name);
  if (problem) {
    c.error(problem);
    return;
  }
  c.busy(true);
  try {
    await saveDivision(input, props.division?.id);
    props.onSaved(props.division ? "Division was Updated" : "New Division Added");
  } catch (e) {
    c.error(message(e));
  } finally {
    c.busy(false);
  }
}
function useDivisionForm(props: Props) {
  const [error, setError] = createSignal("");
  const [busy, setBusy] = createSignal(false);
  const form = createForm(() => ({
    defaultValues: { name: props.division?.name ?? "" },
    onSubmit: ({ value }) => persist(value, props, { error: setError, busy: setBusy }),
  }));
  return { form, error, busy };
}
export function DivisionForm(props: Props) {
  const m = useDivisionForm(props);
  return (
    <Modal
      title={props.division ? "Edit Division" : "Add Division"}
      subtitle={
        props.division
          ? "Edit the information for this division"
          : "Please fill information to add division"
      }
      onClose={props.onClose}
    >
      <form
        noValidate
        onSubmit={(e) => {
          e.preventDefault();
          void m.form.handleSubmit();
        }}
      >
        <div class="modal-body">
          <Notice text={m.error()} error />
          <m.form.Field name="name">
            {(field) => (
              <Field label="Division Name" required>
                <input
                  type="text"
                  value={field().state.value}
                  placeholder="Input division name"
                  onInput={(e) => field().handleChange(e.currentTarget.value)}
                />
              </Field>
            )}
          </m.form.Field>
        </div>
        <FormFooter
          busy={m.busy()}
          onCancel={props.onClose}
          submit={props.division ? "Update" : "Create"}
        />
      </form>
    </Modal>
  );
}
