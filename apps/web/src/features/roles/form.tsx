import { Value } from "@sinclair/typebox/value";
import { createForm } from "@tanstack/solid-form";
import { createQuery } from "@tanstack/solid-query";
import { createSignal, For, Show } from "solid-js";
import { Field, FormFooter, Modal, Notice } from "../../components/ui";
import { message } from "../../lib/client";
import { listPermissions, type Role, RoleInput, saveRole } from "./api";

const moduleNames: Record<string, string> = {
  ticket: "Ticket",
  workflow: "Workflow",
  division: "Divisions",
  project: "Project",
  category: "Category",
  user: "User",
  role: "Role",
};
export function RoleForm(props: {
  role?: Role;
  readonly?: boolean;
  onClose: () => void;
  onSaved: (text: string) => void;
}) {
  const permissions = createQuery(() => ({ queryKey: ["permissions"], queryFn: listPermissions }));
  const [error, setError] = createSignal("");
  const [busy, setBusy] = createSignal(false);
  const form = createForm(() => ({
    defaultValues: {
      name: props.role?.name ?? "",
      description: props.role?.description ?? "",
      permissionKeys: props.role?.permissionKeys ?? [],
    },
    onSubmit: async ({ value }) => {
      setError("");
      if (!Value.Check(RoleInput, value)) {
        setError("Role Name is Required (2-80 characters)");
        return;
      }
      setBusy(true);
      try {
        await saveRole(value, props.role);
        props.onSaved(props.role ? "Role was Updated" : "New Role Added");
      } catch (e) {
        setError(message(e));
      } finally {
        setBusy(false);
      }
    },
  }));
  return (
    <Modal
      title={props.readonly ? "Permission Details" : props.role ? "Edit Role" : "Create Role"}
      subtitle={
        props.readonly
          ? "View this permission of the role."
          : props.role
            ? "Edit information with this following role"
            : "Please fill information to add role"
      }
      onClose={props.onClose}
      wide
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
              <Field label="Role Name" required>
                <input
                  value={field().state.value}
                  disabled={props.readonly || props.role?.isSystem}
                  placeholder="Input role name"
                  onInput={(e) => field().handleChange(e.currentTarget.value)}
                />
              </Field>
            )}
          </form.Field>
          <form.Field name="description">
            {(field) => (
              <Field label="Description">
                <input
                  value={field().state.value}
                  disabled={props.readonly}
                  placeholder="Input description"
                  onInput={(e) => field().handleChange(e.currentTarget.value)}
                />
              </Field>
            )}
          </form.Field>
          <section>
            <h3>Permissions</h3>
            <Show
              when={!permissions.isPending}
              fallback={<p role="status">Memuat permission...</p>}
            >
              <Show
                when={!permissions.isError}
                fallback={
                  <>
                    <Notice text={message(permissions.error)} error />
                    <button type="button" onClick={() => void permissions.refetch()}>
                      Coba lagi
                    </button>
                  </>
                }
              >
                <form.Field name="permissionKeys">
                  {(field) => (
                    <For each={permissions.data}>
                      {(group) => (
                        <div class="permission-group">
                          <strong>{moduleNames[group.module] ?? group.module}</strong>
                          <div class="permission-options">
                            <For each={group.actions}>
                              {(action) => (
                                <label>
                                  <input
                                    type="checkbox"
                                    disabled={props.readonly}
                                    checked={field().state.value.includes(
                                      `${group.module}.${action}`,
                                    )}
                                    onChange={(e) => {
                                      const key = `${group.module}.${action}`;
                                      field().handleChange(
                                        e.currentTarget.checked
                                          ? [...field().state.value, key]
                                          : field().state.value.filter((k) => k !== key),
                                      );
                                    }}
                                  />
                                  {action[0]?.toUpperCase() + action.slice(1)}
                                </label>
                              )}
                            </For>
                          </div>
                        </div>
                      )}
                    </For>
                  )}
                </form.Field>
              </Show>
            </Show>
          </section>
        </div>
        <Show
          when={!props.readonly}
          fallback={
            <footer class="form-footer">
              <button type="button" class="secondary" onClick={props.onClose}>
                Close
              </button>
            </footer>
          }
        >
          <FormFooter
            busy={busy() || permissions.isPending || permissions.isError}
            onCancel={props.onClose}
            submit={props.role ? "Update" : "Create"}
          />
        </Show>
      </form>
    </Modal>
  );
}
