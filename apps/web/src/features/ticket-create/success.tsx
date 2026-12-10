import { createSignal } from "solid-js";
import { Toast } from "../../components/feedback";
import { Icon } from "../../components/icon";
import { Notice } from "../../components/ui";
import type { CreatedTicket } from "./api";
import { TicketDialog } from "./dialog";
export function TicketSuccess(props: { ticket: CreatedTicket; onClose: () => void }) {
  const [copied, setCopied] = createSignal("");
  const [copyError, setCopyError] = createSignal("");
  async function copy() {
    setCopied("");
    setCopyError("");
    try {
      await navigator.clipboard.writeText(props.ticket.code);
      setCopied("Ticket Code Copied to Clipboard");
    } catch {
      setCopyError("Tidak dapat menyalin kode. Silakan salin secara manual.");
    }
  }
  return (
    <TicketDialog
      title="Ticket created"
      subtitle={"Your ticket has been created, here\u2019s the ticket information:"}
      success
      onClose={props.onClose}
    >
      <Toast text={copied()} onDismiss={() => setCopied("")} />
      <Notice text={copyError()} error />
      <dl class="ticket-result">
        <div>
          <dt>Ticket ID</dt>
          <dd class="ticket-code-copy">
            <span class="ticket-code">{props.ticket.code}</span>
            <button type="button" class="icon-button" aria-label="Copy" onClick={() => void copy()}>
              <Icon name="copy" size={16} />
            </button>
          </dd>
        </div>
        <div>
          <dt>Ticket Name</dt>
          <dd>{props.ticket.title}</dd>
        </div>
      </dl>
      <footer class="ticket-dialog-footer">
        <button type="button" class="secondary" onClick={props.onClose}>
          Cancel
        </button>
      </footer>
    </TicketDialog>
  );
}
