import { Show } from "solid-js";
import { Notice } from "../../components/ui";
import { useAudit } from "./state";
import { AuditFilterForm, AuditResults } from "./views";
import "./audit.css";

const SUBTITLE = "Manage your record";

function AuditTrail() {
  const m = useAudit();
  return (
    <>
      <header class="page-heading">
        <div>
          <h1>All Record</h1>
          <p>{SUBTITLE}</p>
        </div>
      </header>
      <Show when={!m.session.isPending} fallback={<p role="status">Memuat sesi...</p>}>
        <Show when={m.allowed()} fallback={<Notice text="Anda tidak memiliki akses." error />}>
          <AuditFilterForm model={m} />
          <AuditResults model={m} />
        </Show>
      </Show>
    </>
  );
}

export default { path: "/audit", component: AuditTrail };
