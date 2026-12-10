import { For, Show } from "solid-js";
import type { TicketMonitor } from "./api";
export function MonitorInformation(props: { ticket: TicketMonitor }) {
  const fields = () => [
    ["Ticket Title", props.ticket.title],
    ["Title Status", props.ticket.status],
    ["Category", props.ticket.category.name],
    ["From Division", props.ticket.fromDivision.name],
    ["To Division", props.ticket.toDivision.name],
    [
      "Date Updated",
      new Intl.DateTimeFormat("en-GB", {
        dateStyle: "long",
        timeStyle: "short",
        timeZone: "Asia/Jakarta",
      }).format(new Date(props.ticket.lastUpdatedAt)),
    ],
  ];
  return (
    <section class="monitor-information">
      <h2>Ticket Information</h2>
      <dl>
        <For each={fields()}>
          {(row) => (
            <>
              <dt>{row[0]}</dt>
              <dd>
                <Show when={row[0] === "Title Status"} fallback={row[1]}>
                  <span class="detail-status" data-status={props.ticket.status}>
                    {props.ticket.status}
                  </span>
                </Show>
              </dd>
            </>
          )}
        </For>
      </dl>
    </section>
  );
}
