import { createQuery } from "@tanstack/solid-query";
import { Show } from "solid-js";
import { Modal, Notice } from "../../components/ui";
import { message } from "../../lib/client";
import { loadPreview } from "./api";
export function TicketPreview(props: { id: string; code: string; onClose: () => void }) {
  const detail = createQuery(() => ({
    queryKey: ["dashboard-preview", props.id],
    queryFn: () => loadPreview(props.id),
    retry: false,
  }));
  return (
    <Modal title={props.code} onClose={props.onClose}>
      <div class="modal-body">
        <Show when={!detail.isPending} fallback={<p role="status">Memuat tiket...</p>}>
          <Show
            when={!detail.isError}
            fallback={
              <>
                <Notice text={message(detail.error)} error />
                <button type="button" onClick={() => void detail.refetch()}>
                  Coba lagi
                </button>
              </>
            }
          >
            <Show when={detail.data}>
              {(ticket) => (
                <dl class="dashboard-preview">
                  <dt>Title</dt>
                  <dd>{ticket().title}</dd>
                  <dt>Description</dt>
                  <dd>{ticket().description}</dd>
                  <dt>Status</dt>
                  <dd>{ticket().status}</dd>
                  <dt>Category</dt>
                  <dd>{ticket().category.name}</dd>
                  <dt>Project</dt>
                  <dd>{ticket().project?.name ?? "-"}</dd>
                </dl>
              )}
            </Show>
          </Show>
        </Show>
      </div>
      <footer class="form-footer">
        <button type="button" class="secondary" onClick={props.onClose}>
          Close
        </button>
      </footer>
    </Modal>
  );
}
