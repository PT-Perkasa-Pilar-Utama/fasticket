import { A, useNavigate, useSearchParams } from "@solidjs/router";
import { createSignal, Show } from "solid-js";
import { RequestError } from "../../lib/response-errors";
import { resetPassword } from "./api";
import { AuthLayout, PasswordField, PRIMARY_BUTTON_CLASS, Toast } from "./auth-ui";
import { COPY } from "./copy";
import { resetErrors } from "./reset-schema";

type Outcome = { status: "done" | "rejected" } | { status: "failed"; message: string };

function failedReset(cause: unknown): Outcome {
  if (cause instanceof RequestError && cause.code === "INVALID_OR_EXPIRED_TOKEN")
    return { status: "rejected" };
  return { status: "failed", message: cause instanceof Error ? cause.message : COPY.generic };
}

async function sendReset(token: string, password: string): Promise<Outcome> {
  try {
    await resetPassword(token, password);
    return { status: "done" };
  } catch (cause) {
    return failedReset(cause);
  }
}

// [COPY-TBD Q-NN] Title, subtitle, placeholder, button and link text await BA approval.
export function ResetPasswordPage() {
  const navigate = useNavigate();
  const [params] = useSearchParams();
  const token = () => (typeof params.token === "string" ? params.token : "");
  const [password, setPassword] = createSignal("");
  const [confirm, setConfirm] = createSignal("");
  const [errors, setErrors] = createSignal<ReturnType<typeof resetErrors>>({});
  const [failure, setFailure] = createSignal("");
  const [rejected, setRejected] = createSignal(false);
  const [busy, setBusy] = createSignal(false);

  function show(outcome: Outcome) {
    if (outcome.status === "done")
      navigate("/login", { replace: true, state: { passwordReset: true } });
    if (outcome.status === "rejected") setRejected(true);
    if (outcome.status === "failed") setFailure(outcome.message);
  }

  async function submit() {
    if (busy()) return;
    setFailure("");
    const found = resetErrors(password(), confirm());
    setErrors(found);
    if (Object.keys(found).length > 0) return;
    setBusy(true);
    const outcome = await sendReset(token(), password());
    setBusy(false);
    show(outcome);
  }

  return (
    <Show
      when={token() && !rejected()}
      fallback={
        <AuthLayout title="Link expired" subtitle={COPY.invalidToken}>
          <A
            href="/forgot-password"
            class={`${PRIMARY_BUTTON_CLASS} mt-6 text-white! no-underline!`}
          >
            Request New Link
          </A>
        </AuthLayout>
      }
    >
      <AuthLayout title="Reset Password" subtitle="Create a new password for your account">
        <Toast kind="error" text={failure()} />
        <form
          noValidate
          class="mt-8 space-y-6"
          onSubmit={(event) => {
            event.preventDefault();
            void submit();
          }}
        >
          <div class="grid gap-6 sm:grid-cols-2">
            <PasswordField
              label="New Password"
              name="password"
              required
              autocomplete="new-password"
              value={password()}
              error={errors().password}
              disabled={busy()}
              onInput={setPassword}
            />
            <PasswordField
              label="Confirm New Password"
              name="confirmPassword"
              required
              autocomplete="new-password"
              value={confirm()}
              error={errors().confirmPassword}
              disabled={busy()}
              onInput={setConfirm}
            />
          </div>
          <div class="flex justify-end">
            <button type="submit" class={PRIMARY_BUTTON_CLASS} disabled={busy()}>
              {busy() ? COPY.pending : "Reset Password"}
            </button>
          </div>
        </form>
      </AuthLayout>
    </Show>
  );
}
