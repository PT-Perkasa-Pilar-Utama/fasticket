import { For, Show } from "solid-js";
import { Modal, Notice } from "../../components/ui";
import type { Attachment, TicketDetail } from "./api";
import { useAttachments } from "./attachment-state";
import { FileIcon } from "./file-icon";

function AttachmentRow(props: {
  file: Attachment;
  busy: boolean;
  onOpen: (download: boolean) => void;
}) {
  return (
    <div class="detail-attachment">
      <FileIcon name="image" />
      <span>
        <strong>{props.file.originalName}</strong>
        <small>{(props.file.sizeBytes / 1024 / 1024).toFixed(1)}MB</small>
      </span>
      <button
        type="button"
        class="icon-button"
        disabled={props.busy}
        aria-label={"Download " + props.file.originalName}
        onClick={() => props.onOpen(true)}
      >
        <FileIcon name="download" />
      </button>
      <button
        type="button"
        class="icon-button"
        disabled={props.busy}
        aria-label={"View " + props.file.originalName}
        onClick={() => props.onOpen(false)}
      >
        <FileIcon name="view" />
      </button>
    </div>
  );
}
export function Attachments(props: { ticket: TicketDetail }) {
  const model = useAttachments();
  return (
    <section class="detail-panel">
      <h2>Attachment</h2>
      <Notice text={model.error()} error />
      <Show
        when={props.ticket.attachments}
        fallback={
          <p role="status">
            {props.ticket.attachmentCount
              ? "Tidak dapat memuat daftar lampiran."
              : "Tidak ada lampiran."}
          </p>
        }
      >
        <For each={props.ticket.attachments}>
          {(file) => (
            <AttachmentRow
              file={file}
              busy={model.busy()}
              onOpen={(download) => void model.open(file, download)}
            />
          )}
        </For>
      </Show>
      <Show when={model.preview()}>
        {(file) => (
          <Modal title={file().name} onClose={model.close}>
            <div class="modal-body">
              <img src={file().url} alt={file().name} />
            </div>
          </Modal>
        )}
      </Show>
    </section>
  );
}
