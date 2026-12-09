import { ATTACHMENT_MIME_TYPES } from "@fasticket/shared";
import { createSignal, onCleanup } from "solid-js";
import { message } from "../../lib/client";
import { type Attachment, getAttachment } from "./api";

type Preview = { url: string; name: string };
interface FileState {
  urls: Set<string>;
  active: boolean;
  preview: () => Preview | undefined;
  setPreview: (file: Preview | undefined) => void;
  setBusy: (busy: boolean) => void;
  setError: (text: string) => void;
}
function close(state: FileState) {
  const file = state.preview();
  if (file) {
    URL.revokeObjectURL(file.url);
    state.urls.delete(file.url);
  }
  state.setPreview(undefined);
}
async function open(state: FileState, file: Attachment, download: boolean) {
  state.setBusy(true);
  state.setError("");
  try {
    const blob = await getAttachment(file.id);
    if (!state.active) return;
    if (!ATTACHMENT_MIME_TYPES.some((type) => type === blob.type))
      throw new Error("Format lampiran tidak didukung.");
    const url = URL.createObjectURL(blob);
    state.urls.add(url);
    if (!download) {
      close(state);
      state.setPreview({ url, name: file.originalName });
      return;
    }
    const link = document.createElement("a");
    link.href = url;
    link.download = file.originalName;
    link.click();
  } catch (error) {
    if (state.active) state.setError(message(error));
  } finally {
    if (state.active) state.setBusy(false);
  }
}
export function useAttachments() {
  const [preview, setPreview] = createSignal<Preview>();
  const [error, setError] = createSignal("");
  const [busy, setBusy] = createSignal(false);
  const state: FileState = {
    urls: new Set(),
    active: true,
    preview,
    setPreview,
    setError,
    setBusy,
  };
  onCleanup(() => {
    state.active = false;
    for (const url of state.urls) URL.revokeObjectURL(url);
  });
  return {
    preview,
    error,
    busy,
    close: () => close(state),
    open: (file: Attachment, download: boolean) => open(state, file, download),
  };
}
