import { Show } from "solid-js";
import { Field, Modal } from "../../components/ui";
import { MonitorInformation } from "./information";
import { useMonitor } from "./state";
import "./monitor.css";
export default function MonitorDialog(props: { onClose: () => void }) {
  const m = useMonitor();
  return (
    <Modal
      title="Check Ticket Status"
      subtitle="Input your Ticket ID to check your ticket status."
      onClose={props.onClose}
      class="monitor-dialog"
    >
      <form onSubmit={m.submit} noValidate>
        <div class="modal-body">
          <Field label="Ticket ID" required error={m.error()}>
            <input
              value={m.code()}
              maxLength={17}
              placeholder="TKT-20260205-0001"
              disabled={m.lookup.isPending}
              onInput={(e) => m.change(e.currentTarget.value)}
            />
          </Field>
          <Show when={m.lookup.data}>{(ticket) => <MonitorInformation ticket={ticket()} />}</Show>
        </div>
        <footer class="form-footer">
          <button
            type="button"
            class="secondary"
            disabled={m.lookup.isPending}
            onClick={props.onClose}
          >
            Cancel
          </button>
          <button
            type="submit"
            class="primary"
            disabled={m.lookup.isPending}
            aria-busy={m.lookup.isPending}
          >
            Check
          </button>
        </footer>
      </form>
    </Modal>
  );
}
