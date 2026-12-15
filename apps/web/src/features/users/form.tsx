import { ERROR_CODES } from "@fasticket/shared";
import { Value } from "@sinclair/typebox/value";
import { createForm } from "@tanstack/solid-form";
import { createQuery } from "@tanstack/solid-query";
import { createSignal, For, Show } from "solid-js";
import { Options } from "../../components/options";
import { Field, FormFooter, Modal, Notice } from "../../components/ui";
import { message } from "../../lib/client";
import { getOptions } from "../../lib/resources";
import { RequestError, responseFields } from "../../lib/response-errors";
import { type Input, InputSchema, saveUser, type User } from "./api";
import { initialUser, userErrors, userInput, type Values } from "./model";
import { PasswordInput } from "./password-input";
export function UserForm(props: {
  user?: User;
  onClose: () => void;
  onSaved: (text: string) => void;
}) {
  const divisions = createQuery(() => ({
    queryKey: ["divisions"],
    queryFn: () => getOptions("divisions"),
  }));
  const roles = createQuery(() => ({
    queryKey: ["role-options"],
    queryFn: () => getOptions("roles"),
  }));
  const [error, setError] = createSignal("");
  const [errors, setErrors] = createSignal<Record<string, string>>({});
  const [busy, setBusy] = createSignal(false);
  async function submit({ value }: { value: Values }) {
    const fields = userErrors(value, Boolean(props.user));
    setErrors(fields);
    setError("");
    if (Object.keys(fields).length) return;
    const input = userInput(value, Boolean(props.user));
    if (!Value.Check(InputSchema, input)) {
      setError("Periksa format email dan panjang password (8-128 karakter).");
      return;
    }
    await persist(input);
  }
  async function persist(input: Input) {
    setBusy(true);
    try {
      await saveUser(input, props.user?.id);
      props.onSaved(props.user ? "User was Updated" : "New User Added");
    } catch (e) {
      setErrors(responseFields(e));
      const text = message(e);
      setError(text);
      clearDuplicate(e);
    } finally {
      setBusy(false);
    }
  }
  function clearDuplicate(error: unknown) {
    if (!(error instanceof RequestError)) return;
    if (error.code === ERROR_CODES.DUPLICATE_USERNAME) form.setFieldValue("username", "");
    if (error.code === ERROR_CODES.DUPLICATE_EMAIL) form.setFieldValue("email", "");
  }
  const form = createForm(() => ({
    defaultValues: initialUser(props.user),
    onSubmit: submit,
  }));
  return (
    <Modal
      title={props.user ? "Edit User" : "Add User"}
      subtitle={
        props.user
          ? "Edit this information with following user"
          : "Please fill information to add user"
      }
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
          <Show when={divisions.isError || roles.isError}>
            <Notice text="Daftar pilihan gagal dimuat." error />
            <button
              type="button"
              class="secondary"
              onClick={() => {
                void divisions.refetch();
                void roles.refetch();
              }}
            >
              Coba lagi
            </button>
          </Show>
          <For each={["username", "email", "name"] as const}>
            {(name) => (
              <form.Field name={name}>
                {(field) => (
                  <Field
                    label={name[0]?.toUpperCase() + name.slice(1)}
                    required
                    error={errors()[name]}
                  >
                    <input
                      autocomplete={name === "email" ? "email" : "off"}
                      type={name === "email" ? "email" : "text"}
                      value={field().state.value}
                      onInput={(e) => field().handleChange(e.currentTarget.value)}
                      placeholder={name === "email" ? "someone@company.com" : `Input ${name}`}
                    />
                  </Field>
                )}
              </form.Field>
            )}
          </For>
          <Show when={!props.user}>
            <div class="form-grid">
              <For each={["password", "confirm"] as const}>
                {(name) => (
                  <form.Field name={name}>
                    {(field) => (
                      <Field
                        label={name === "password" ? "Password" : "Confirm Password"}
                        required
                        error={errors()[name]}
                      >
                        <PasswordInput
                          value={field().state.value}
                          onChange={(value) => field().handleChange(value)}
                        />
                      </Field>
                    )}
                  </form.Field>
                )}
              </For>
            </div>
          </Show>
          <div class="form-grid">
            <form.Field name="divisionId">
              {(field) => (
                <Field label="Division" required error={errors().divisionId}>
                  <select
                    value={field().state.value}
                    onChange={(e) => field().handleChange(e.currentTarget.value)}
                  >
                    <Options
                      items={divisions.data}
                      current={props.user?.division}
                      value={field().state.value}
                      placeholder="Select Division"
                    />
                  </select>
                </Field>
              )}
            </form.Field>
            <form.Field name="roleId">
              {(field) => (
                <Field label="Role">
                  <select
                    value={field().state.value}
                    onChange={(e) => field().handleChange(e.currentTarget.value)}
                  >
                    <Options
                      items={roles.data?.toSorted((a, b) => a.name.localeCompare(b.name, "en"))}
                      current={props.user?.role}
                      value={field().state.value}
                      placeholder={props.user ? undefined : "Default (User)"}
                    />
                  </select>
                </Field>
              )}
            </form.Field>
          </div>
        </div>
        <FormFooter
          busy={busy()}
          onCancel={props.onClose}
          submit={props.user ? "Update" : "Create"}
        />
      </form>
    </Modal>
  );
}
