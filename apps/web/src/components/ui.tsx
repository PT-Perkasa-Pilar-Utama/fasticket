import * as Dialog from "@kobalte/core/dialog";
import { createEffect, createSignal, createUniqueId, For, type JSX, onMount, Show } from "solid-js";
import { Icon } from "./icon";
export function Modal(props: {
  title: string;
  subtitle?: string;
  onClose: () => void;
  children: JSX.Element;
  wide?: boolean;
}) {
  return (
    <Dialog.Root
      open
      onOpenChange={(open) => {
        if (!open) props.onClose();
      }}
    >
      <Dialog.Portal>
        <Dialog.Overlay class="modal-overlay" />
        <div class="modal-position">
          <Dialog.Content classList={{ modal: true, wide: props.wide }}>
            <header>
              <Dialog.Title>{props.title}</Dialog.Title>
              <Dialog.CloseButton class="icon-button" aria-label="Close">
                <Icon name="close" />
              </Dialog.CloseButton>
              <Show when={props.subtitle}>
                <Dialog.Description>{props.subtitle}</Dialog.Description>
              </Show>
            </header>
            {props.children}
          </Dialog.Content>
        </div>
      </Dialog.Portal>
    </Dialog.Root>
  );
}
export function Field(props: {
  label: string;
  required?: boolean;
  error?: string;
  children: JSX.Element;
}) {
  const id = createUniqueId();
  let root: HTMLDivElement | undefined;
  const [control, setControl] = createSignal<Element>();
  onMount(() => setControl(root?.querySelector("input, select, textarea") ?? undefined));
  createEffect(() => {
    const element = control();
    if (!element) return;
    element.id = id;
    element.setAttribute("aria-invalid", String(Boolean(props.error)));
    element.setAttribute("aria-describedby", `${id}-error`);
  });
  return (
    <div class="field" ref={root}>
      <label for={id} classList={{ "is-required": props.required }}>
        {props.label}
      </label>
      {props.children}
      <Show when={props.error}>
        <small id={`${id}-error`} class="field-error" role="alert">
          {props.error}
        </small>
      </Show>
    </div>
  );
}
export function Actions(props: {
  onEdit: () => void;
  onDelete: () => void;
  disableDelete?: boolean;
  disableEdit?: boolean;
}) {
  return (
    <div class="row-actions">
      <button
        type="button"
        class="icon-button"
        aria-label="Update"
        disabled={props.disableEdit}
        onClick={props.onEdit}
      >
        <Icon name="edit" />
      </button>
      <button
        type="button"
        class="icon-button danger"
        aria-label="Delete"
        disabled={props.disableDelete}
        onClick={props.onDelete}
      >
        <Icon name="delete" />
      </button>
    </div>
  );
}
export function PageHeading(props: {
  title: string;
  subtitle: string;
  action: string;
  onAction: () => void;
  canCreate?: boolean;
}) {
  return (
    <div class="page-heading">
      <div>
        <h1>{props.title}</h1>
        <p>{props.subtitle}</p>
      </div>
      <Show when={props.canCreate !== false}>
        <button type="button" class="primary" onClick={props.onAction}>
          <Icon name="plus" />
          {props.action}
        </button>
      </Show>
    </div>
  );
}
export function Notice(props: { text: string; error?: boolean }) {
  return (
    <Show when={props.text}>
      <div role={props.error ? "alert" : "status"} classList={{ notice: true, error: props.error }}>
        {props.text}
      </div>
    </Show>
  );
}
export function FormFooter(props: { busy?: boolean; onCancel: () => void; submit: string }) {
  return (
    <footer class="form-footer">
      <button type="button" class="secondary" disabled={props.busy} onClick={props.onCancel}>
        Cancel
      </button>
      <button type="submit" class="primary" disabled={props.busy}>
        {props.busy ? "Menyimpan..." : props.submit}
      </button>
    </footer>
  );
}
export function Confirm(props: {
  kind: string;
  busy: boolean;
  error: string;
  onClose: () => void;
  onConfirm: () => void;
}) {
  return (
    <Modal title={`Are you sure want to delete this ${props.kind}?`} onClose={props.onClose}>
      <div class="modal-body">
        <p>This action cannot be undone and irreversible</p>
        <Notice text={props.error} error />
      </div>
      <footer class="form-footer">
        <button type="button" class="secondary" disabled={props.busy} onClick={props.onClose}>
          No
        </button>
        <button type="button" class="destructive" disabled={props.busy} onClick={props.onConfirm}>
          Yes
        </button>
      </footer>
    </Modal>
  );
}
export function Pagination(props: {
  page: number;
  total: number;
  size: number;
  onPage: (page: number) => void;
}) {
  const pages = () => Math.max(1, Math.ceil(props.total / props.size));
  return (
    <div class="pagination">
      <span>
        Showing {props.total ? (props.page - 1) * props.size + 1 : 0}-
        {Math.min(props.page * props.size, props.total)} of {props.total} records
      </span>
      <nav aria-label="Pagination">
        <button
          type="button"
          class="secondary"
          disabled={props.page <= 1}
          onClick={() => props.onPage(props.page - 1)}
        >
          Previous
        </button>
        <For each={Array.from({ length: pages() }, (_, i) => i + 1)}>
          {(page) => (
            <button
              type="button"
              aria-label={`Page ${page}`}
              aria-current={page === props.page ? "page" : undefined}
              onClick={() => props.onPage(page)}
            >
              {page}
            </button>
          )}
        </For>
        <button
          type="button"
          class="secondary"
          disabled={props.page >= pages()}
          onClick={() => props.onPage(props.page + 1)}
        >
          next
        </button>
      </nav>
    </div>
  );
}
