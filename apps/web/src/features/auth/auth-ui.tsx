import { createSignal, createUniqueId, type JSX, Show } from "solid-js";
import { Icon } from "../../components/icon";

export const PRIMARY_BUTTON_CLASS =
  "inline-flex items-center justify-center rounded-lg bg-blue-700 px-5 py-2.5 text-sm font-medium text-white hover:bg-blue-800 focus-visible:outline-2 focus-visible:outline-offset-2 focus-visible:outline-slate-400 disabled:cursor-not-allowed disabled:bg-slate-200 disabled:text-slate-500";
export const LINK_CLASS = "text-sm text-blue-700! underline! hover:text-blue-800!";
const INPUT_CLASS =
  "w-full min-w-0 rounded-lg border bg-white px-3 py-2 text-base text-slate-900 outline-none placeholder:text-slate-400 focus:border-blue-700 disabled:bg-slate-50";

export function AuthLayout(props: { title: string; subtitle: string; children: JSX.Element }) {
  return (
    <main class="flex min-h-screen flex-col items-center gap-10 bg-slate-50 px-4 py-12">
      <div class="flex items-center gap-3 text-4xl font-bold text-blue-700 italic">
        <Icon name="ticket" size={44} />
        Fasticket
      </div>
      <section class="w-full max-w-2xl rounded-xl border border-slate-200 bg-white p-6 shadow-sm">
        <h1 class="text-2xl font-bold text-slate-900">{props.title}</h1>
        <p class="mt-1 text-sm text-slate-900">{props.subtitle}</p>
        {props.children}
      </section>
    </main>
  );
}

export function Toast(props: { kind: "error" | "success"; text: string }) {
  return (
    <Show when={props.text}>
      <div
        role={props.kind === "error" ? "alert" : "status"}
        class="fixed top-6 left-1/2 z-50 w-[calc(100%-2rem)] max-w-2xl -translate-x-1/2"
      >
        <div
          class="flex items-center gap-3 rounded-lg border border-l-4 px-4 py-3 text-sm text-slate-800 shadow-md"
          classList={{
            "border-red-700 bg-red-50": props.kind === "error",
            "border-emerald-700 bg-emerald-50": props.kind === "success",
          }}
        >
          <span
            aria-hidden="true"
            class="flex h-6 w-6 shrink-0 items-center justify-center rounded-full text-white"
            classList={{
              "bg-red-700": props.kind === "error",
              "bg-emerald-700": props.kind === "success",
            }}
          >
            {props.kind === "error" ? "✕" : "✓"}
          </span>
          <span class="min-w-0 break-words">{props.text}</span>
        </div>
      </div>
    </Show>
  );
}

export function FieldShell(props: {
  id: string;
  label: string;
  required?: boolean;
  error?: string;
  children: JSX.Element;
}) {
  return (
    <div class="min-w-0">
      <label for={props.id} class="mb-1.5 block text-sm text-slate-900">
        {props.label}
        <Show when={props.required}>
          <span class="text-red-600">*</span>
        </Show>
      </label>
      {props.children}
      <Show when={props.error}>
        <small id={`${props.id}-error`} role="alert" class="mt-1 block text-sm text-red-700">
          {props.error}
        </small>
      </Show>
    </div>
  );
}

export function inputClass(hasError: boolean): string {
  return `${INPUT_CLASS} ${hasError ? "border-red-600" : "border-slate-300"}`;
}

export function TextField(props: {
  label: string;
  name: string;
  value: string;
  onInput: (value: string) => void;
  required?: boolean;
  type?: "text" | "email";
  placeholder?: string;
  autocomplete?: string;
  error?: string;
  disabled?: boolean;
}) {
  const id = createUniqueId();
  return (
    <FieldShell id={id} label={props.label} required={props.required} error={props.error}>
      <input
        id={id}
        name={props.name}
        type={props.type ?? "text"}
        class={inputClass(Boolean(props.error))}
        value={props.value}
        placeholder={props.placeholder}
        autocomplete={props.autocomplete}
        disabled={props.disabled}
        aria-invalid={Boolean(props.error)}
        aria-describedby={props.error ? `${id}-error` : undefined}
        onInput={(event) => props.onInput(event.currentTarget.value)}
      />
    </FieldShell>
  );
}

export function PasswordField(props: {
  label: string;
  name: string;
  value: string;
  onInput: (value: string) => void;
  required?: boolean;
  autocomplete: "current-password" | "new-password";
  error?: string;
  disabled?: boolean;
}) {
  const id = createUniqueId();
  const [visible, setVisible] = createSignal(false);
  return (
    <FieldShell id={id} label={props.label} required={props.required} error={props.error}>
      <div class="relative">
        <input
          id={id}
          name={props.name}
          type={visible() ? "text" : "password"}
          class={`${inputClass(Boolean(props.error))} pr-10`}
          value={props.value}
          placeholder="********"
          autocomplete={props.autocomplete}
          disabled={props.disabled}
          aria-invalid={Boolean(props.error)}
          aria-describedby={props.error ? `${id}-error` : undefined}
          onInput={(event) => props.onInput(event.currentTarget.value)}
        />
        <button
          type="button"
          class="absolute inset-y-0 right-0 flex items-center px-3 text-slate-400 hover:text-slate-700"
          aria-label={visible() ? "Hide password" : "Show password"}
          aria-pressed={visible()}
          onClick={() => setVisible(!visible())}
        >
          <svg
            aria-hidden="true"
            viewBox="0 0 24 24"
            class="h-4 w-4"
            fill="none"
            stroke="currentColor"
            stroke-width="2"
            stroke-linecap="round"
            stroke-linejoin="round"
          >
            <path d="M2 12s3.5-7 10-7 10 7 10 7-3.5 7-10 7S2 12 2 12Z" />
            <circle cx="12" cy="12" r="3" />
            <Show when={visible()}>
              <path d="M3 3l18 18" />
            </Show>
          </svg>
        </button>
      </div>
    </FieldShell>
  );
}
