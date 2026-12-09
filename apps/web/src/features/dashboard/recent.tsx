import { For } from "solid-js";
import type { RecentTicket } from "./api";

function RecentItem(props: { ticket: RecentTicket; onSelect: () => void }) {
  return (
    <button type="button" class="dashboard-recent-ticket" onClick={props.onSelect}>
      <span>
        <strong>{props.ticket.title}</strong>
        <small>
          {props.ticket.code} -{" "}
          {new Intl.DateTimeFormat("en-GB").format(new Date(props.ticket.createdAt))}
        </small>
      </span>
      <span class="dashboard-badge" data-status={props.ticket.status}>
        {props.ticket.status}
      </span>
    </button>
  );
}
export function RecentTickets(props: {
  tickets: RecentTicket[] | undefined;
  onSelect: (ticket: RecentTicket) => void;
}) {
  return (
    <section class="dashboard-panel">
      <h2>Recent Ticket</h2>
      <div class="dashboard-recent">
        <For each={props.tickets} fallback={<p>Tidak ada tiket untuk ditampilkan</p>}>
          {(ticket) => <RecentItem ticket={ticket} onSelect={() => props.onSelect(ticket)} />}
        </For>
      </div>
    </section>
  );
}
