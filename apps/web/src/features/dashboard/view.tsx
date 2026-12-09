import { Show } from "solid-js";
import { Notice } from "../../components/ui";
import { message } from "../../lib/client";
import { DashboardHeading } from "./heading";
import { TicketPreview } from "./preview";
import { RecentTickets } from "./recent";
import { useDashboard } from "./state";
import { Divisions, Summary } from "./summary";
import "./dashboard.css";
export default function Dashboard() {
  const m = useDashboard();
  return (
    <div class="dashboard">
      <DashboardHeading model={m} />
      <Show when={!m.data.isPending} fallback={<p role="status">Memuat dashboard...</p>}>
        <Show
          when={!m.data.isError}
          fallback={
            <>
              <Notice text={message(m.data.error)} error />
              <button type="button" class="secondary" onClick={() => void m.data.refetch()}>
                Coba lagi
              </button>
            </>
          }
        >
          <Show when={m.data.data}>
            {(summary) => (
              <>
                <Summary data={summary()} />
                <div class="dashboard-columns">
                  <Divisions data={summary()} />
                  <RecentTickets tickets={m.recent()} onSelect={m.setSelected} />
                </div>
              </>
            )}
          </Show>
        </Show>
      </Show>
      <Show when={m.selected()}>
        {(ticket) => (
          <TicketPreview
            id={ticket().id}
            code={ticket().code}
            onClose={() => m.setSelected(undefined)}
          />
        )}
      </Show>
    </div>
  );
}
