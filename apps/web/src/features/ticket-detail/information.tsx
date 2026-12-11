import { For, Show } from "solid-js";
import type { TicketDetail } from "./api";
export function Information(props: { ticket: TicketDetail }) {
  const fields = () => [
    [
      "Date Created",
      new Intl.DateTimeFormat("en-GB", {
        dateStyle: "long",
        timeStyle: "short",
        timeZone: "Asia/Jakarta",
      }).format(new Date(props.ticket.createdAt)),
    ],
    ["Destined Division", props.ticket.destinationDivision.name],
    ["Project", props.ticket.project?.name ?? "-"],
    ["Category", props.ticket.category.name],
    ["Created by", props.ticket.createdBy.name],
  ];
  return (
    <section class="detail-panel">
      <h2>Ticket Information</h2>
      <dl class="detail-fields">
        <For each={fields()}>
          {(field) => (
            <>
              <dt>{field[0]}</dt>
              <dd>{field[1]}</dd>
            </>
          )}
        </For>
      </dl>
      <p class="detail-label">Description</p>
      <p class="detail-description">{props.ticket.description}</p>
      <Show when={props.ticket.status === "Pending" && props.ticket.pending}>
        {(info) => (
          <div class="detail-pending">
            <p class="detail-label">Pending Information</p>
            <p>
              Estimasi: {info().estimate} {info().range}
            </p>
            <p class="detail-description">{info().reason}</p>
          </div>
        )}
      </Show>
      <Show when={props.ticket.project}>
        <span class="sr-only">Project ticket</span>
      </Show>
    </section>
  );
}
