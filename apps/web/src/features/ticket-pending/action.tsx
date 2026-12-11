import { PENDING_RANGES, type PendingRange } from "@fasticket/shared";
import { For, Show } from "solid-js";
import { Toast } from "../../components/feedback";
import { Field, FormFooter, Modal, Notice } from "../../components/ui";
import { message } from "../../lib/client";
import type { TicketDetail } from "../ticket-detail/api";
import { useAction } from "./state";

type Model = ReturnType<typeof useAction>;

function PendingDialog(props: { model: Model }) {
  const m = props.model;
  return (
    <Modal title="Pending Ticket" onClose={m.close} class="ticket-pending-dialog">
      <form
        class="modal-body"
        noValidate
        onSubmit={(event) => {
          event.preventDefault();
          m.submit();
        }}
      >
        <Field label="Estimasi" required error={m.errors().estimate}>
          <input
            type="number"
            min="1"
            step="1"
            value={m.form().estimate}
            onInput={(event) => m.setForm({ ...m.form(), estimate: event.currentTarget.value })}
          />
        </Field>
        <Field label="Satuan" required>
          <select
            value={m.form().range}
            onChange={(event) =>
              m.setForm({ ...m.form(), range: event.currentTarget.value as PendingRange })
            }
          >
            <For each={PENDING_RANGES}>{(range) => <option value={range}>{range}</option>}</For>
          </select>
        </Field>
        <Field label="Alasan" required error={m.errors().reason}>
          <textarea
            rows={4}
            value={m.form().reason}
            onInput={(event) => m.setForm({ ...m.form(), reason: event.currentTarget.value })}
          />
        </Field>
        <Notice text={m.pause.isError ? message(m.pause.error) : ""} error />
        <FormFooter busy={m.pause.isPending} onCancel={m.close} submit="Submit" />
      </form>
    </Modal>
  );
}

export default function PendingTicketAction(props: { ticket: TicketDetail }) {
  const m = useAction(props);
  return (
    <Show when={m.allowed()}>
      <Toast text={m.notice()} onDismiss={() => m.setNotice("")} />
      <button
        type="button"
        class="secondary"
        disabled={!m.canPause() || m.busy()}
        onClick={m.openForm}
      >
        Pending
      </button>
      <button
        type="button"
        class="secondary"
        disabled={!m.canResume() || m.busy()}
        onClick={m.resumeWork}
      >
        Lanjutkan
      </button>
      <Notice text={m.resume.isError ? message(m.resume.error) : ""} error />
      <Show when={m.open()}>
        <PendingDialog model={m} />
      </Show>
    </Show>
  );
}
