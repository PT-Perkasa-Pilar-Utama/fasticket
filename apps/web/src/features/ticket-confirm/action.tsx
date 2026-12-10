import * as Dialog from "@kobalte/core/dialog";
import { Show } from "solid-js";
import { Toast } from "../../components/feedback";
import { message } from "../../lib/client";
import type { TicketDetail } from "../ticket-detail/api";
import { useAction } from "./state";
import "./action.css";

type Model = ReturnType<typeof useAction>;

import { ConfirmationFooter, ConfirmationMessage } from "./confirmation-parts";

function Confirmation(props: { model: Model }) {
  const m = props.model;
  return (
    <Dialog.Root
      open
      onOpenChange={(value) => {
        if (!value) m.close();
      }}
    >
      <Dialog.Portal>
        <Dialog.Overlay class="modal-overlay" />
        <div class="modal-position">
          <Dialog.Content
            class="modal delete-confirm ticket-confirm-dialog"
            aria-busy={m.mutation.isPending}
          >
            <ConfirmationMessage />
            <Show when={m.mutation.isError}>
              <p role="alert" class="confirmation-error">
                {message(m.mutation.error)}
              </p>
            </Show>
            <ConfirmationFooter model={m} />
          </Dialog.Content>
        </div>
      </Dialog.Portal>
    </Dialog.Root>
  );
}
export default function TicketAction(props: { ticket: TicketDetail }) {
  const m = useAction(props);
  return (
    <Show when={m.allowed()}>
      <Toast text={m.notice()} onDismiss={() => m.setNotice("")} />
      <button
        type="button"
        class="primary"
        disabled={!m.eligible() || m.mutation.isPending}
        onClick={() => m.setOpen(true)}
      >
        Done
      </button>
      <Show when={m.open()}>
        <Confirmation model={m} />
      </Show>
    </Show>
  );
}
