import * as Dialog from "@kobalte/core/dialog";
import type { useAction } from "./state";

type Model = ReturnType<typeof useAction>;
export function ConfirmationMessage() {
  return (
    <div class="confirmation-message">
      <svg width="32" height="32" viewBox="0 0 32 32" aria-hidden="true">
        <circle cx="16" cy="16" r="16" fill="#384fd8" />
        <path
          d="M12 11a4 4 0 1 1 6 3.5c-2 1-2 2-2 4"
          fill="none"
          stroke="white"
          stroke-width="2"
          stroke-linecap="round"
        />
        <circle cx="16" cy="24" r="1" fill="white" />
      </svg>
      <div>
        <Dialog.Title>Are you sure this ticket is resolved?</Dialog.Title>
        <Dialog.Description>Once you confirm the ticket is resolved,</Dialog.Description>
      </div>
    </div>
  );
}
export function ConfirmationFooter(props: { model: Model }) {
  const m = props.model;
  return (
    <footer class="form-footer">
      <button
        type="button"
        class="secondary"
        disabled={!m.eligible() || m.mutation.isPending}
        onClick={() => m.submit(false)}
      >
        No
      </button>
      <button
        type="button"
        class="primary"
        disabled={!m.eligible() || m.mutation.isPending}
        onClick={() => m.submit(true)}
      >
        Yes
      </button>
    </footer>
  );
}
