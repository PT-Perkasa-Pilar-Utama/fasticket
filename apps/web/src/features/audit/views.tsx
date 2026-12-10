import * as Dialog from "@kobalte/core/dialog";
import { For, Show } from "solid-js";
import { Icon } from "../../components/icon";
import { Field, Notice, Pagination } from "../../components/ui";
import { message } from "../../lib/client";
import type { AuditRow } from "./api";
import {
  AUDIT_PAGE_SIZE,
  type AuditOrder,
  type AuditSortBy,
  activityLabel,
  formatDateActivity,
  formatTimeActivity,
  usernameLabel,
} from "./rules";
import type { AuditModel } from "./state";

type Props = { model: AuditModel };
const HEADERS = ["Activity Type", "Username", "Date Activity", "Time Activity", "Actions"];

export function AuditFilterForm(props: Props) {
  const m = props.model;
  return (
    <>
      <form
        class="filters audit-filters"
        onSubmit={(event) => {
          event.preventDefault();
          m.apply();
        }}
      >
        <Field label="Search">
          <input
            type="search"
            list="audit-actor-suggestions"
            placeholder="Search keywords"
            value={m.draft().q}
            onInput={(event) => m.change("q", event.currentTarget.value)}
          />
          <datalist id="audit-actor-suggestions">
            <For each={m.actors.data ?? []}>
              {(actor) => <option value={actor.username ?? actor.name}>{actor.name}</option>}
            </For>
          </datalist>
        </Field>
        <Field label="Date Activity">
          <input
            type="date"
            aria-label="Date Activity"
            value={m.draft().date}
            onInput={(event) => m.change("date", event.currentTarget.value)}
          />
        </Field>
        <Field label="Sort by">
          <select
            value={m.draft().sortBy}
            onChange={(event) => m.change("sortBy", event.currentTarget.value as AuditSortBy)}
          >
            <option value="">No sort</option>
            <option value="date">Date Activity</option>
            <option value="activity">Activity Type</option>
            <option value="username">Username</option>
          </select>
        </Field>
        <Field label="Order">
          <select
            value={m.draft().order}
            onChange={(event) => m.change("order", event.currentTarget.value as AuditOrder)}
          >
            <option value="desc">Newest First</option>
            <option value="asc">Oldest First</option>
          </select>
        </Field>
        <button class="primary" type="submit">
          <Icon name="filter" size={16} />
          Apply Filter
        </button>
      </form>
      <Notice text={m.actors.isError ? "Daftar pelaku gagal dimuat." : ""} error />
    </>
  );
}

function AuditTableRow(props: { row: AuditRow; onInspect: (row: AuditRow) => void }) {
  return (
    <tr>
      <td>{activityLabel(props.row.action)}</td>
      <td>{usernameLabel(props.row.actor)}</td>
      <td class="audit-time">{formatDateActivity(props.row.createdAt)}</td>
      <td class="audit-time">{formatTimeActivity(props.row.createdAt)}</td>
      <td>
        <button
          type="button"
          class="audit-action-btn"
          aria-label={`View detail ${activityLabel(props.row.action)}`}
          onClick={() => props.onInspect(props.row)}
        >
          <Icon name="eye" size={18} />
        </button>
      </td>
    </tr>
  );
}

function AuditTable(props: { rows: AuditRow[]; onInspect: (row: AuditRow) => void }) {
  return (
    <div class="table-wrap audit-table">
      <table>
        <thead>
          <tr>
            <For each={HEADERS}>{(header) => <th>{header}</th>}</For>
          </tr>
        </thead>
        <tbody>
          <For each={props.rows}>
            {(row) => <AuditTableRow row={row} onInspect={props.onInspect} />}
          </For>
        </tbody>
      </table>
      <Show when={!props.rows.length}>
        <p class="empty">Tidak ada data untuk ditampilkan.</p>
      </Show>
    </div>
  );
}

function RecordDetailDialog(props: { row: AuditRow; onClose: () => void }) {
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
          <Dialog.Content class="ticket-dialog audit-detail-dialog">
            <header>
              <div>
                <Dialog.Title>Record Activity Detail</Dialog.Title>
                <Dialog.Description>
                  {activityLabel(props.row.action)} ({props.row.action})
                </Dialog.Description>
              </div>
              <Dialog.CloseButton class="icon-button" aria-label="Close">
                <Icon name="close" size={16} />
              </Dialog.CloseButton>
            </header>
            <dl class="audit-detail-grid">
              <div>
                <dt>Activity Type</dt>
                <dd>{activityLabel(props.row.action)}</dd>
              </div>
              <div>
                <dt>Username</dt>
                <dd>{usernameLabel(props.row.actor)}</dd>
              </div>
              <div>
                <dt>Actor Name</dt>
                <dd>{props.row.actor?.name ?? "-"}</dd>
              </div>
              <div>
                <dt>Date Activity</dt>
                <dd>{formatDateActivity(props.row.createdAt)}</dd>
              </div>
              <div>
                <dt>Time Activity</dt>
                <dd>{formatTimeActivity(props.row.createdAt)}</dd>
              </div>
              <div>
                <dt>IP Address</dt>
                <dd>{props.row.ipAddress ?? "-"}</dd>
              </div>
              <div>
                <dt>Entity</dt>
                <dd>
                  {props.row.entityType}
                  <Show when={props.row.entityId}> ({props.row.entityId})</Show>
                </dd>
              </div>
              <div>
                <dt>Record ID</dt>
                <dd class="audit-mono">{props.row.id}</dd>
              </div>
              <Show when={props.row.userAgent}>
                <div class="audit-detail-full">
                  <dt>User Agent</dt>
                  <dd>{props.row.userAgent}</dd>
                </div>
              </Show>
              <div class="audit-detail-full">
                <dt>Metadata</dt>
                <dd>
                  <Show when={props.row.metadata} fallback="-">
                    <pre class="audit-metadata">{JSON.stringify(props.row.metadata, null, 2)}</pre>
                  </Show>
                </dd>
              </div>
            </dl>
          </Dialog.Content>
        </div>
      </Dialog.Portal>
    </Dialog.Root>
  );
}

export function AuditResults(props: Props) {
  const m = props.model;
  return (
    <Show when={!m.rows.isPending} fallback={<p role="status">Memuat audit...</p>}>
      <Show
        when={!m.rows.isError}
        fallback={
          <>
            <Notice text={message(m.rows.error)} error />
            <button type="button" onClick={() => void m.rows.refetch()}>
              Coba lagi
            </button>
          </>
        }
      >
        <Show when={m.rows.data}>
          {(result) => (
            <>
              <AuditTable rows={m.visibleRows()} onInspect={(row) => m.setSelectedRow(row)} />
              <Pagination
                page={m.page()}
                total={result().meta.total}
                size={AUDIT_PAGE_SIZE}
                onPage={m.setPage}
              />
              <Show when={m.selectedRow()}>
                {(row) => <RecordDetailDialog row={row()} onClose={() => m.setSelectedRow(null)} />}
              </Show>
            </>
          )}
        </Show>
      </Show>
    </Show>
  );
}
