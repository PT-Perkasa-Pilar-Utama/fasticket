import { Field } from "../../components/ui";
import TicketMonitorTrigger from "../ticket-monitor/trigger";
import type { DashboardModel } from "./state";
export function DashboardHeading(props: { model: DashboardModel }) {
  return (
    <header class="dashboard-heading">
      <div>
        <h1>Welcome, {props.model.actor.data?.name}</h1>
        <p>Administer organizational roles to establish clear responsibilities.</p>
      </div>
      <div class="dashboard-search-actions">
        <Field label="Search Tickets">
          <input
            type="search"
            placeholder="Search ticket"
            value={props.model.search()}
            aria-description="Search the ten most recent tickets"
            onInput={(event) => props.model.setSearch(event.currentTarget.value)}
          />
        </Field>
        <TicketMonitorTrigger />
      </div>
    </header>
  );
}
