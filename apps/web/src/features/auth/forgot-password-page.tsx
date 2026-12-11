import { A } from "@solidjs/router";
import { createSignal } from "solid-js";
import { forgotPassword } from "./api";
import { AuthLayout, LINK_CLASS, PRIMARY_BUTTON_CLASS, TextField, Toast } from "./auth-ui";
import { COPY } from "./copy";
import { emailError } from "./reset-schema";

// [COPY-TBD Q-NN] Title, subtitle, placeholder, button and link text await BA approval.
export function ForgotPasswordPage() {
  const [email, setEmail] = createSignal("");
  const [error, setError] = createSignal<string>();
  const [failure, setFailure] = createSignal("");
  const [sent, setSent] = createSignal(false);
  const [busy, setBusy] = createSignal(false);

  async function submit() {
    if (busy()) return;
    setFailure("");
    setSent(false);
    const found = emailError(email());
    setError(found);
    if (found) return;
    setBusy(true);
    try {
      await forgotPassword(email().trim());
      setSent(true);
    } catch (cause) {
      setFailure(cause instanceof Error ? cause.message : COPY.generic);
    } finally {
      setBusy(false);
    }
  }

  return (
    <AuthLayout title="Forgot Password" subtitle="Enter your email to reset your password">
      <Toast kind="error" text={failure()} />
      <Toast kind="success" text={sent() ? COPY.resetRequested : ""} />
      <form
        noValidate
        class="mt-8 space-y-6"
        onSubmit={(event) => {
          event.preventDefault();
          void submit();
        }}
      >
        <TextField
          label="Email"
          name="email"
          type="email"
          required
          value={email()}
          placeholder="Input email"
          autocomplete="email"
          error={error()}
          disabled={busy()}
          onInput={setEmail}
        />
        <div class="flex flex-wrap items-center justify-between gap-3">
          <A href="/login" class={LINK_CLASS}>
            ← Back to login
          </A>
          <button type="submit" class={PRIMARY_BUTTON_CLASS} disabled={busy()}>
            {busy() ? COPY.pending : "Send Reset Link"}
          </button>
        </div>
      </form>
    </AuthLayout>
  );
}
