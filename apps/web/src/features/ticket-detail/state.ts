import { useParams } from "@solidjs/router";
import { createQuery, type QueryClient, useQueryClient } from "@tanstack/solid-query";
import { createSignal } from "solid-js";
import { message } from "../../lib/client";
import { type Actor, getSession } from "../../lib/session";
import { acknowledge, getDetail } from "./api";

async function load(id: string, actor: Actor | undefined, cache: QueryClient) {
  const ticket = await getDetail(id);
  const canAcknowledge =
    actor?.permissions.includes("ticket.update") &&
    (actor.role.name === "Admin" ||
      (actor.role.name === "Head of Division" &&
        actor.division.id === ticket.destinationDivision.id));
  if (ticket.status !== "Open" || !canAcknowledge) return ticket;
  const updated = await acknowledge(ticket.id);
  await Promise.all([
    cache.invalidateQueries({ queryKey: ["tickets"] }),
    cache.invalidateQueries({ queryKey: ["dashboard"] }),
  ]);
  return updated;
}
export function useDetail() {
  const params = useParams();
  const cache = useQueryClient();
  const [notice, setNotice] = createSignal("");
  const actor = createQuery(() => ({ queryKey: ["session"], queryFn: getSession }));
  const detail = createQuery(() => ({
    queryKey: ["ticket-detail", params.id],
    enabled: actor.isSuccess,
    retry: false,
    queryFn: () => load(params.id ?? "", actor.data, cache),
  }));
  async function copy() {
    try {
      await navigator.clipboard.writeText(detail.data?.code ?? "");
      setNotice("Ticket Code Copied to Clipboard");
    } catch (error) {
      setNotice(message(error));
    }
  }
  return { actor, detail, notice, setNotice, copy };
}
