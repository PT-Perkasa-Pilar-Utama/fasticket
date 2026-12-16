import { Value } from "@sinclair/typebox/value";
import { createForm } from "@tanstack/solid-form";
import { createQuery } from "@tanstack/solid-query";
import { createSignal, Show } from "solid-js";
import { Field, FormFooter, Modal, Notice } from "../../components/ui";
import { message } from "../../lib/client";
import { listPermissions, type Role, RoleInput, saveRole } from "./api";
import { PermissionMatrix } from "./permission-matrix";
import "./roles.css";
export function RoleForm(props: {
  role?: Role;
  readonly?: boolean;
  onClose: () => void;
  onSaved: (text: string, permissionsChanged: boolean) => void;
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
        const permissionsChanged = await saveRole(value, props.role);
        props.onSaved(props.role ? "Role was Updated" : "New Role Added", permissionsChanged);
      } catch (e) {
        setError(message(e));
      } finally {
        setBusy(false);
      }
    },
  }));
  return (
    <Modal
      title={props.readonly ? "View Permission" : props.role ? "Edit Role" : "Add Role"}
      subtitle={
        props.readonly
          ? "View this permission of the role."
          : props.role
            ? "Edit information with this following role"
            : "Please fill information to add role"
      }
      onClose={props.onClose}
      class="role-dialog"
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
          <Show
            when={!props.readonly}
            fallback={
              <dl class="role-details">
                <div>
                  <dt>Username</dt>
                  <dd>{props.role?.name}</dd>
                </div>
                <div>
                  <dt>Description</dt>
                  <dd>{props.role?.description || "-"}</dd>
                </div>
              </dl>
            }
          >
            <form.Field name="name">
              {(field) => (
                <Field label="Role Name" required>
                  <input
                    value={field().state.value}
                    disabled={props.readonly || props.role?.isSystem}
                    placeholder="Input username"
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
                    placeholder="Input name"
                    onInput={(e) => field().handleChange(e.currentTarget.value)}
                  />
                </Field>
              )}
            </form.Field>
          </Show>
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
                    <PermissionMatrix
                      groups={permissions.data ?? []}
                      selected={field().state.value}
                      readonly={props.readonly}
                      onChange={(keys) => field().handleChange(keys)}
                    />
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
