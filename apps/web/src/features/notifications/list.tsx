import { For, Show } from "solid-js";
import { Notice } from "../../components/ui";
import { message } from "../../lib/client";
import { NotificationItem } from "./item";
import type { NotificationsModel } from "./state";

function NotificationPages(props: { model: NotificationsModel }) {
  const m = props.model;
  return (
    <Show when={(m.list.data?.meta?.totalPages ?? 1) > 1}>
      <nav aria-label="Notification pagination">
        <button type="button" disabled={m.page() <= 1} onClick={() => m.setPage(m.page() - 1)}>
          Previous
        </button>
        <span>{m.page()}</span>
        <button
          type="button"
          disabled={m.page() >= (m.list.data?.meta?.totalPages ?? 1)}
          onClick={() => m.setPage(m.page() + 1)}
        >
          next
        </button>
      </nav>
    </Show>
  );
}
export function NotificationList(props: { model: NotificationsModel }) {
  const m = props.model;
  return (
    <>
      <Show when={!m.list.isPending} fallback={<p role="status">Memuat notifikasi...</p>}>
        <Show
          when={!m.list.isError}
          fallback={
            <>
              <Notice text={message(m.list.error)} error />
              <button type="button" onClick={() => void m.list.refetch()}>
                Coba lagi
              </button>
            </>
          }
        >
          <Show when={m.list.data?.data.length} fallback={<p>Belum ada notifikasi.</p>}>
            <ol>
              <For each={m.list.data?.data}>
                {(item) => (
                  <NotificationItem
                    item={item}
                    onSelect={(event) => void m.selected(item, event)}
                  />
                )}
              </For>
            </ol>
          </Show>
          <NotificationPages model={m} />
        </Show>
      </Show>
      <Show when={m.count.isError}>
        <Notice text={message(m.count.error)} error />
      </Show>
    </>
  );
}
