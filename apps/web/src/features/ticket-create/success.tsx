import { createSignal } from "solid-js";
import { Icon } from "../../components/icon";
import { Modal, Notice } from "../../components/ui";
import type { CreatedTicket } from "./api";
export function TicketSuccess(props: { ticket: CreatedTicket; onClose: () => void }) {
  const [copied, setCopied] = createSignal("");
  async function copy() {
    try {
      await navigator.clipboard.writeText(props.ticket.code);
      setCopied("Ticket Code Copied to Clipboard");
    } catch {
      setCopied("Tidak dapat menyalin kode. Silakan salin secara manual.");
    }
  }
  return (
    <Modal
      title="Ticket Created"
      subtitle="Your ticket has been created, here’s the ticket information:"
      onClose={props.onClose}
    >
      <div class="modal-body">
        <Notice text={copied()} />
        <div>
          <strong>Ticket Code</strong>
          <div class="ticket-code">{props.ticket.code}</div>
        </div>
        <div>
          <strong>Ticket Name</strong>
          <p>{props.ticket.title}</p>
        </div>
      </div>
      <footer class="form-footer">
        <button type="button" class="secondary" onClick={() => void copy()}>
          <Icon name="copy" />
          Copy
        </button>
        <button type="button" class="primary" onClick={props.onClose}>
          Close
        </button>
      </footer>
    </Modal>
  );
}
