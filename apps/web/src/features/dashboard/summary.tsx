import { TICKET_STATUSES } from "@fasticket/shared";
import { For, Show } from "solid-js";
import type { DashboardData } from "./api";
import { StatusIcon } from "./icons";
export function Summary(props: { data: DashboardData }) {
  return (
    <section aria-label="Ticket by status">
      <h2>Ticket by status</h2>
      <div class="dashboard-status-grid">
        <article class="dashboard-total">
          <h3>
            <StatusIcon status="All Tickets" />
            <span>All Tickets</span>
          </h3>
          <output aria-label="Total Tickets">{props.data.total}</output>
        </article>
        <For each={TICKET_STATUSES}>
          {(status) => (
            <article>
              <h3>
                <StatusIcon status={status} />
                <span>{status}</span>
              </h3>
              <output aria-label={status + " tickets"}>{props.data.byStatus[status] ?? 0}</output>
            </article>
          )}
        </For>
      </div>
    </section>
  );
}

function DivisionRow(props: { name: string; count: number; max: number }) {
  return (
    <div class="dashboard-bar-row">
      <span>{props.name}</span>
      <div class="dashboard-bar-track">
        <meter aria-label={props.name} min={0} max={props.max} value={props.count} />
      </div>
      <strong>{props.count}</strong>
    </div>
  );
}
function DivisionAxis(props: { max: number }) {
  return (
    <div class="dashboard-chart-axis" aria-hidden="true">
      <For each={[0, 1, 2, 3, 4, 5, 6]}>{(tick) => <span>{(props.max / 6) * tick}</span>}</For>
    </div>
  );
}
export function Divisions(props: { data: DashboardData }) {
  const max = () =>
    Math.max(6, Math.ceil(Math.max(0, ...props.data.byDivision.map((row) => row.count)) / 6) * 6);
  return (
    <section class="dashboard-panel dashboard-division-panel">
      <h2>Ticket by Division</h2>
      <div class="dashboard-chart">
        <For each={props.data.byDivision} fallback={<p>Tidak ada tiket untuk ditampilkan</p>}>
          {(row) => <DivisionRow name={row.division.name} count={row.count} max={max()} />}
        </For>
      </div>
      <Show when={props.data.byDivision.length > 0}>
        <DivisionAxis max={max()} />
      </Show>
    </section>
  );
}
