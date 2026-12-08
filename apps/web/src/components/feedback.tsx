import * as Dialog from "@kobalte/core/dialog";
import { createEffect, onCleanup, Show } from "solid-js";
import { Icon } from "./icon";
import "../styles/feedback.css";

function FeedbackIcon(props: { warning?: boolean }) {
  return (
    <svg class="feedback-icon" width="28" height="28" viewBox="0 0 28 28" aria-hidden="true">
      <circle cx="14" cy="14" r="14" fill="currentColor" />
      <Show
        when={props.warning}
        fallback={
          <path
            d="m8 14 4 4 8-9"
            fill="none"
            stroke="white"
            stroke-width="2"
            stroke-linecap="round"
            stroke-linejoin="round"
          />
        }
      >
        <path d="M14 6v10" stroke="white" stroke-width="2" stroke-linecap="round" />
        <circle cx="14" cy="21" r="1.2" fill="white" />
      </Show>
    </svg>
  );
}

export function Toast(props: { text: string; onDismiss: () => void }) {
  createEffect(() => {
    if (!props.text) return;
    const timer = window.setTimeout(props.onDismiss, 3000);
    onCleanup(() => window.clearTimeout(timer));
  });
  return (
    <Show when={props.text}>
      <div class="success-toast" role="status">
        <FeedbackIcon />
        <span>{props.text}</span>
        <button
          type="button"
          class="icon-button toast-close"
          aria-label="Close notification"
          onClick={props.onDismiss}
        >
          <Icon name="close" size={16} />
        </button>
      </div>
    </Show>
  );
}

export function Confirm(props: {
  kind: string;
  name?: string;
  busy: boolean;
  error: string;
  onClose: () => void;
  onConfirm: () => void;
}) {
  const returnFocus = document.activeElement;
  return (
    <Dialog.Root
      open
      onOpenChange={(open) => {
        if (!open && !props.busy) props.onClose();
      }}
    >
      <Dialog.Portal>
        <Dialog.Overlay class="modal-overlay" />
        <div class="modal-position">
          <Dialog.Content
            class="modal delete-confirm"
            aria-busy={props.busy}
            onCloseAutoFocus={(event) => {
              event.preventDefault();
              if (returnFocus instanceof HTMLElement && returnFocus.isConnected)
                returnFocus.focus();
            }}
          >
            <div class="confirmation-message">
              <FeedbackIcon warning />
              <div>
                <Dialog.Title>
                  Are you sure want to delete this {props.kind}
                  {props.name ? ` (${props.name})` : ""}?
                </Dialog.Title>
                <Dialog.Description>
                  This action cannot be undone and irreversible
                </Dialog.Description>
              </div>
            </div>
            <Show when={props.error}>
              <p class="confirmation-error" role="alert">
                {props.error}
              </p>
            </Show>
            <footer class="form-footer">
              <button type="button" class="secondary" disabled={props.busy} onClick={props.onClose}>
                Cancel
              </button>
              <button
                type="button"
                class="destructive"
                disabled={props.busy}
                onClick={props.onConfirm}
              >
                {props.busy ? "Deleting..." : "Delete"}
              </button>
            </footer>
          </Dialog.Content>
        </div>
      </Dialog.Portal>
    </Dialog.Root>
  );
}
