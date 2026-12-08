import type { TicketRow } from "./api";
import { TicketDialog } from "./dialog";
export function TicketPreview(props: { ticket: TicketRow; onClose: () => void }) {
  return (
    <TicketDialog title={props.ticket.code} onClose={props.onClose}>
      <dl class="ticket-result">
        <div>
          <dt>Title</dt>
          <dd>{props.ticket.title}</dd>
        </div>
        <div>
          <dt>Status</dt>
          <dd>{props.ticket.status}</dd>
        </div>
        <div>
          <dt>Category</dt>
          <dd>{props.ticket.category.name}</dd>
        </div>
        <div>
          <dt>Tanggal Dibuat</dt>
          <dd>{new Date(props.ticket.createdAt).toLocaleDateString("en-GB")}</dd>
        </div>
      </dl>
      <footer class="ticket-dialog-footer">
        <button type="button" class="secondary" onClick={props.onClose}>
          Close
        </button>
      </footer>
    </TicketDialog>
  );
}
