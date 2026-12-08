import { createSignal } from "solid-js";
export function PasswordInput(props: { value: string; onChange: (value: string) => void }) {
  const [visible, setVisible] = createSignal(false);
  return (
    <div class="password-control">
      <input
        type={visible() ? "text" : "password"}
        autocomplete="new-password"
        value={props.value}
        onInput={(e) => props.onChange(e.currentTarget.value)}
      />
      <button
        type="button"
        class="icon-button"
        aria-label={visible() ? "Hide password" : "Show password"}
        aria-pressed={visible()}
        onClick={() => setVisible(!visible())}
      >
        <svg
          width="16"
          height="16"
          viewBox="0 0 24 24"
          fill="none"
          stroke="currentColor"
          aria-hidden="true"
        >
          <path d="M2 12s4-7 10-7 10 7 10 7-4 7-10 7S2 12 2 12Z" />
          <circle cx="12" cy="12" r="3" />
        </svg>
      </button>
    </div>
  );
}
