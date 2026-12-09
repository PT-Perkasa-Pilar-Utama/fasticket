import { createQuery } from "@tanstack/solid-query";
import { createSignal } from "solid-js";
import { getSession } from "../../lib/session";
import { loadDashboard, type RecentTicket } from "./api";
export function useDashboard() {
  const actor = createQuery(() => ({ queryKey: ["session"], queryFn: getSession }));
  const data = createQuery(() => ({
    queryKey: ["dashboard", actor.data?.id],
    queryFn: loadDashboard,
    enabled: actor.isSuccess,
    retry: false,
  }));
  const [selected, setSelected] = createSignal<RecentTicket>();
  const [search, setSearch] = createSignal("");
  const recent = () =>
    data.data?.recentTickets
      .slice(0, 10)
      .filter((ticket) =>
        (ticket.title + " " + ticket.code).toLowerCase().includes(search().trim().toLowerCase()),
      );
  return { actor, data, selected, setSelected, search, setSearch, recent };
}
export type DashboardModel = ReturnType<typeof useDashboard>;
