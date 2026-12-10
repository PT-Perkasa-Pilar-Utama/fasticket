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
  const recent = () => data.data?.recentTickets.slice(0, 10);
  return { actor, data, selected, setSelected, recent };
}
export type DashboardModel = ReturnType<typeof useDashboard>;
