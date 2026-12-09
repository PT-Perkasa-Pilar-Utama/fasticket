import "./dialog.css";
import * as Dialog from "@kobalte/core/dialog";
import { type JSX, Show } from "solid-js";
import { Icon } from "../../components/icon";
export function TicketDialog(props: {
  title: string;
  subtitle?: string;
  success?: boolean;
  onClose: () => void;
  children: JSX.Element;
}) {
  return (
    <Dialog.Root
      open
      onOpenChange={(open) => {
        if (!open) props.onClose();
      }}
    >
      <Dialog.Portal>
        <Dialog.Overlay class="modal-overlay" />
        <div class="modal-position">
          <Dialog.Content
            classList={{ "ticket-dialog": true, "ticket-dialog--success": props.success }}
          >
            <header>
              <Show when={props.success}>
                <svg
                  class="ticket-success-icon"
                  width="32"
                  height="32"
                  viewBox="0 0 32 32"
                  aria-hidden="true"
                >
                  <circle cx="16" cy="16" r="16" fill="#397C61" />
                  <path
                    d="m10 16 4 4 8-9"
                    fill="none"
                    stroke="white"
                    stroke-width="2.5"
                    stroke-linecap="round"
                    stroke-linejoin="round"
                  />
                </svg>
              </Show>
              <div>
                <Dialog.Title>{props.title}</Dialog.Title>
                <Show when={props.subtitle}>
                  <Dialog.Description>{props.subtitle}</Dialog.Description>
                </Show>
              </div>
              <Show when={!props.success}>
                <Dialog.CloseButton class="icon-button" aria-label="Close">
                  <Icon name="close" size={16} />
                </Dialog.CloseButton>
              </Show>
            </header>
            {props.children}
          </Dialog.Content>
        </div>
      </Dialog.Portal>
    </Dialog.Root>
  );
}
