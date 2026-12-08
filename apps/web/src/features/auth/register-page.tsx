import { A, useNavigate } from "@solidjs/router";
import { createForm } from "@tanstack/solid-form";
import { createQuery } from "@tanstack/solid-query";
import { createSignal, createUniqueId } from "solid-js";
import { Options } from "../../components/options";
import { listRegistrationDivisions, register } from "./api";
import {
  AuthLayout,
  FieldShell,
  inputClass,
  LINK_CLASS,
  PasswordField,
  PRIMARY_BUTTON_CLASS,
  TextField,
  Toast,
} from "./auth-ui";
import { COPY, type FieldName } from "./copy";
import { registerFailure } from "./errors";
import { type FieldErrors, toRegisterInput, validateRegister } from "./schema";

export function RegisterPage() {
  const navigate = useNavigate();
  const divisionId = createUniqueId();
  const [errors, setErrors] = createSignal<FieldErrors>({});
  const [failure, setFailure] = createSignal("");
  const [busy, setBusy] = createSignal(false);

  const divisions = createQuery(() => ({
    queryKey: ["registration", "divisions"],
    queryFn: listRegistrationDivisions,
    retry: false,
  }));

  const form = createForm(() => ({
    defaultValues: {
      name: "",
      username: "",
      email: "",
      password: "",
      confirmPassword: "",
      divisionId: "",
    },
    onSubmit: async ({ value }) => {
      setFailure("");
      const found = validateRegister(value);
      setErrors(found);
      if (Object.keys(found).length > 0) return;

      setBusy(true);
      try {
        await register(toRegisterInput(value));
        navigate("/login", { replace: true, state: { registered: true } });
      } catch (error) {
        const result = registerFailure(error);
        setErrors(result.fields);
        setFailure(result.banner);
      } finally {
        setBusy(false);
      }
    },
  }));

  const clear = (name: FieldName) => setErrors((current) => ({ ...current, [name]: undefined }));

  return (
    <AuthLayout title="Register" subtitle="Create your account">
      <Toast kind="error" text={failure()} />
      <form
        noValidate
        class="mt-8 space-y-5"
        onSubmit={(event) => {
          event.preventDefault();
          void form.handleSubmit();
        }}
      >
        <form.Field name="name">
          {(field) => (
            <TextField
              label="Name"
              name="name"
              required
              value={field().state.value}
              placeholder="Input name"
              autocomplete="name"
              error={errors().name}
              disabled={busy()}
              onInput={(value) => {
                field().handleChange(value);
                clear("name");
              }}
            />
          )}
        </form.Field>
        <form.Field name="username">
          {(field) => (
            <TextField
              label="Username"
              name="username"
              required
              value={field().state.value}
              placeholder="Input username"
              autocomplete="username"
              error={errors().username}
              disabled={busy()}
              onInput={(value) => {
                field().handleChange(value);
                clear("username");
              }}
            />
          )}
        </form.Field>
        <form.Field name="email">
          {(field) => (
            <TextField
              label="Email"
              name="email"
              type="email"
              required
              value={field().state.value}
              placeholder="Input email"
              autocomplete="email"
              error={errors().email}
              disabled={busy()}
              onInput={(value) => {
                field().handleChange(value);
                clear("email");
              }}
            />
          )}
        </form.Field>
        <div class="grid gap-5 sm:grid-cols-2">
          <form.Field name="password">
            {(field) => (
              <PasswordField
                label="Password"
                name="password"
                required
                value={field().state.value}
                autocomplete="new-password"
                error={errors().password}
                disabled={busy()}
                onInput={(value) => {
                  field().handleChange(value);
                  clear("password");
                }}
              />
            )}
          </form.Field>
          <form.Field name="confirmPassword">
            {(field) => (
              <PasswordField
                label="Confirm Password"
                name="confirmPassword"
                required
                value={field().state.value}
                autocomplete="new-password"
                error={errors().confirmPassword}
                disabled={busy()}
                onInput={(value) => {
                  field().handleChange(value);
                  clear("confirmPassword");
                }}
              />
            )}
          </form.Field>
        </div>
        <form.Field name="divisionId">
          {(field) => {
            const error = () =>
              errors().divisionId ?? (divisions.isError ? divisions.error.message : undefined);
            return (
              <FieldShell id={divisionId} label="Division" required error={error()}>
                <select
                  id={divisionId}
                  name="divisionId"
                  class={inputClass(Boolean(error()))}
                  value={field().state.value}
                  disabled={busy()}
                  aria-invalid={Boolean(error())}
                  aria-describedby={error() ? `${divisionId}-error` : undefined}
                  onChange={(event) => {
                    field().handleChange(event.currentTarget.value);
                    clear("divisionId");
                  }}
                >
                  <Options items={divisions.data} placeholder="Select division" />
                </select>
              </FieldShell>
            );
          }}
        </form.Field>
        <div class="flex flex-wrap items-center justify-between gap-3">
          <A href="/login" class={LINK_CLASS}>
            Existing account? Login →
          </A>
          <button type="submit" class={PRIMARY_BUTTON_CLASS} disabled={busy()} aria-busy={busy()}>
            {busy() ? COPY.pending : "Register"}
          </button>
        </div>
      </form>
    </AuthLayout>
  );
}
