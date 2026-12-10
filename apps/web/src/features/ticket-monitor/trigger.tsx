import { createSignal, Show } from "solid-js";
import MonitorDialog from "./dialog";
export default function TicketMonitorTrigger() {
  const [open, setOpen] = createSignal(false);
  return (
    <>
      <button type="button" class="primary monitor-trigger" onClick={() => setOpen(true)}>
        <svg
          width="16"
          height="16"
          viewBox="0 0 24 24"
          fill="none"
          stroke="currentColor"
          stroke-width="1.5"
          aria-hidden="true"
        >
          <circle cx="10" cy="10" r="7" />
          <path d="m15 15 6 6" />
        </svg>
        Search ticket
      </button>
      <Show when={open()}>
        <MonitorDialog onClose={() => setOpen(false)} />
      </Show>
    </>
  );
}
