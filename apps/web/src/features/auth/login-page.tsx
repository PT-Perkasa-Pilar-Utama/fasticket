import { A, useLocation, useNavigate } from "@solidjs/router";
import { createForm } from "@tanstack/solid-form";
import { createSignal } from "solid-js";
import { Toast as SuccessToast } from "../../components/feedback";
import { queryClient, takeSessionNotice } from "../../lib/query-client";
import { login } from "./api";
import {
  AuthLayout,
  LINK_CLASS,
  PasswordField,
  PRIMARY_BUTTON_CLASS,
  TextField,
  Toast,
} from "./auth-ui";
import { COPY } from "./copy";
import { loginFailureMessage } from "./errors";
import { type FieldErrors, toLoginInput, validateLogin } from "./schema";

export function LoginPage() {
  const navigate = useNavigate();
  const location = useLocation<{ registered?: boolean; passwordReset?: boolean }>();
  const [errors, setErrors] = createSignal<FieldErrors>({});
  const [failure, setFailure] = createSignal("");
  const [sessionNotice, setSessionNotice] = createSignal(takeSessionNotice());
  const [busy, setBusy] = createSignal(false);
  const notice = () => {
    if (location.state?.passwordReset) return COPY.passwordReset;
    return location.state?.registered ? COPY.registered : "";
  };

  const form = createForm(() => ({
    defaultValues: { username: "", password: "" },
    onSubmit: async ({ value }) => {
      setFailure("");
      const found = validateLogin(value);
      setErrors(found);
      if (Object.keys(found).length > 0) return;

      setBusy(true);
      try {
        await login(toLoginInput(value));
        queryClient.removeQueries({ queryKey: ["session"] });
        navigate("/", { replace: true });
      } catch (error) {
        setFailure(loginFailureMessage(error));
      } finally {
        setBusy(false);
      }
    },
  }));

  return (
    <AuthLayout title="Login" subtitle="Sign in to your account">
      <SuccessToast text={sessionNotice()} onDismiss={() => setSessionNotice("")} />
      <Toast kind="error" text={failure()} />
      <Toast kind="success" text={failure() ? "" : notice()} />
      <form
        noValidate
        class="mt-8 space-y-5"
        onSubmit={(event) => {
          event.preventDefault();
          void form.handleSubmit();
        }}
      >
        <form.Field name="username">
          {(field) => (
            <TextField
              label="Username"
              name="username"
              value={field().state.value}
              placeholder="Input username"
              autocomplete="username"
              error={errors().username}
              disabled={busy()}
              onInput={field().handleChange}
            />
          )}
        </form.Field>
        <div>
          <form.Field name="password">
            {(field) => (
              <PasswordField
                label="Password"
                name="password"
                value={field().state.value}
                autocomplete="current-password"
                error={errors().password}
                disabled={busy()}
                onInput={field().handleChange}
              />
            )}
          </form.Field>
          <A href="/forgot-password" class={`${LINK_CLASS} mt-1 inline-block text-xs`}>
            Reset password
          </A>
        </div>
        <div class="flex flex-wrap items-center justify-between gap-3">
          <A href="/register" class={LINK_CLASS}>
            New to Fasticket? Register here →
          </A>
          <button type="submit" class={PRIMARY_BUTTON_CLASS} disabled={busy()} aria-busy={busy()}>
            {busy() ? COPY.pending : "Log In"}
          </button>
        </div>
      </form>
    </AuthLayout>
  );
}
