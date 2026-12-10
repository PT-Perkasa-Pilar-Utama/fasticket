import TicketMonitorTrigger from "../ticket-monitor/trigger";
import type { DashboardModel } from "./state";
export function DashboardHeading(props: { model: DashboardModel }) {
  return (
    <header class="dashboard-heading">
      <div>
        <h1>Welcome, {props.model.actor.data?.name}</h1>
        <p>Administer organizational roles to establish clear responsibilities.</p>
      </div>
      <TicketMonitorTrigger />
    </header>
  );
}
