import { createForm } from "@tanstack/solid-form";
import { createSignal } from "solid-js";
import { Field, FormFooter, Modal, Notice } from "../../components/ui";
import { message } from "../../lib/client";
import { type Category, saveCategory } from "./api";
import { nameError } from "./rules";

type Props = { category?: Category; onClose: () => void; onSaved: (text: string) => void };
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
    await saveCategory(input, props.category?.id);
    props.onSaved(props.category ? "Category was Updated" : "New Category Added");
  } catch (e) {
    c.error(message(e));
  } finally {
    c.busy(false);
  }
}
function useCategoryForm(props: Props) {
  const [error, setError] = createSignal("");
  const [busy, setBusy] = createSignal(false);
  const form = createForm(() => ({
    defaultValues: { name: props.category?.name ?? "" },
    onSubmit: ({ value }) => persist(value, props, { error: setError, busy: setBusy }),
  }));
  return { form, error, busy };
}
export function CategoryForm(props: Props) {
  const m = useCategoryForm(props);
  return (
    <Modal
      title={props.category ? "Edit Category" : "Add Category"}
      subtitle={
        props.category
          ? "Edit the information for this category"
          : "Please fill information to add category"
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
              <Field label="Category Name" required>
                <input
                  type="text"
                  value={field().state.value}
                  placeholder="Input category name"
                  onInput={(e) => field().handleChange(e.currentTarget.value)}
                />
              </Field>
            )}
          </m.form.Field>
        </div>
        <FormFooter
          busy={m.busy()}
          onCancel={props.onClose}
          submit={props.category ? "Update" : "Create"}
        />
      </form>
    </Modal>
  );
}
