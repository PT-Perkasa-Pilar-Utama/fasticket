import { useNavigate } from "@solidjs/router";
import { createQuery, type QueryClient, useQueryClient } from "@tanstack/solid-query";
import { createSignal } from "solid-js";
import { message } from "../../lib/client";
import { getNotifications, type Notification, readAll, readOne, unreadCount } from "./api";

function createPanelState() {
  const [open, setOpen] = createSignal(false);
  const [page, setPage] = createSignal(1);
  const [error, setError] = createSignal("");
  return { open, setOpen, page, setPage, error, setError };
}
type PanelState = ReturnType<typeof createPanelState>;
async function openPanel(ui: PanelState, cache: QueryClient, value: boolean) {
  ui.setOpen(value);
  if (!value) return;
  ui.setError("");
  ui.setPage(1);
  try {
    await readAll();
    await cache.invalidateQueries({ queryKey: ["notifications"] });
  } catch (error) {
    ui.setError(message(error));
  }
}
async function select(
  ui: PanelState,
  cache: QueryClient,
  navigate: ReturnType<typeof useNavigate>,
  item: Notification,
  event: MouseEvent,
) {
  event.preventDefault();
  ui.setError("");
  try {
    await readOne(item.id);
    await cache.invalidateQueries({ queryKey: ["notifications"] });
    ui.setOpen(false);
    if (item.ticketId) navigate("/tickets/" + item.ticketId);
  } catch (error) {
    ui.setError(message(error));
  }
}
export function useNotifications() {
  const ui = createPanelState();
  const cache = useQueryClient();
  const navigate = useNavigate();
  const count = createQuery(() => ({
    queryKey: ["notifications", "unread-count"],
    queryFn: unreadCount,
    refetchInterval: 30_000,
    refetchOnWindowFocus: true,
    retry: false,
  }));
  const list = createQuery(() => ({
    queryKey: ["notifications", "list", ui.page()],
    queryFn: () => getNotifications(ui.page()),
    enabled: ui.open(),
    refetchInterval: 30_000,
    retry: false,
  }));
  return {
    ...ui,
    count,
    list,
    opened: (value: boolean) => openPanel(ui, cache, value),
    selected: (item: Notification, event: MouseEvent) => select(ui, cache, navigate, item, event),
  };
}
export type NotificationsModel = ReturnType<typeof useNotifications>;
