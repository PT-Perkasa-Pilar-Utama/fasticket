import { Show } from "solid-js";
import { Notice, PageHeading } from "../../components/ui";
import { useAudit } from "./state";
import { AuditFilterForm, AuditResults } from "./views";
import "./audit.css";

const SUBTITLE = "Manage your record";

function AuditTrail() {
  const m = useAudit();
  return (
    <>
      <PageHeading title="All Record" subtitle={SUBTITLE} />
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
