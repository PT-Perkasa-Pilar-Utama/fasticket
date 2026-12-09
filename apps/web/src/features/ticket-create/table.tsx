import type { TicketStatus } from "@fasticket/shared";
import { For, Show } from "solid-js";
import type { TicketRow } from "./api";

const statusClass: Record<TicketStatus, string> = {
  Open: "open",
  Acknowledged: "acknowledged",
  "In Progress": "in-progress",
  Pending: "pending",
  Fixed: "fixed",
  Done: "done",
};
export function TicketTable(props: {
  tickets: TicketRow[];
  canView: boolean;
  onView: (ticket: TicketRow) => void;
}) {
  return (
    <div class="ticket-table-wrap">
      <table class="ticket-table">
        <colgroup>
          <For each={[1, 2, 3, 4, 5]}>{() => <col />}</For>
          <col class="ticket-actions-column" />
        </colgroup>
        <thead>
          <tr>
            <For each={["Ticket Code", "Title", "Category", "Tanggal Dibuat", "Status", "Actions"]}>
              {(label) => <th>{label}</th>}
            </For>
          </tr>
        </thead>
        <tbody>
          <For each={props.tickets}>
            {(ticket) => (
              <tr>
                <td class="record-id">{ticket.code}</td>
                <td title={ticket.title}>{ticket.title}</td>
                <td title={ticket.category.name}>{ticket.category.name}</td>
                <td>{new Date(ticket.createdAt).toLocaleDateString("en-GB")}</td>
                <td>
                  <span class={`ticket-status ticket-status--${statusClass[ticket.status]}`}>
                    {ticket.status}
                  </span>
                </td>
                <td>
                  <Show when={props.canView}>
                    <button
                      type="button"
                      class="icon-button"
                      aria-label={`View ${ticket.code}`}
                      onClick={() => props.onView(ticket)}
                    >
                      <svg
                        width="18"
                        height="18"
                        viewBox="0 0 24 24"
                        fill="none"
                        stroke="currentColor"
                        stroke-width="1.3"
                        aria-hidden="true"
                      >
                        <path d="M2 12s4-7 10-7 10 7 10 7-4 7-10 7S2 12 2 12Z" />
                        <circle cx="12" cy="12" r="3" />
                      </svg>
                    </button>
                  </Show>
                </td>
              </tr>
            )}
          </For>
        </tbody>
      </table>
      <Show when={!props.tickets.length}>
        <p class="empty">Tidak ada tiket untuk ditampilkan</p>
      </Show>
    </div>
  );
}
