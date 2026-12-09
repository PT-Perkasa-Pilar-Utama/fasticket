import type { TicketPriority } from "@fasticket/shared";
import { contractClient, type Endpoint, unwrap } from "../../lib/client";
import type { TicketDetail } from "../ticket-detail/api";
export type PriorityTicket = TicketDetail;
type Routes = {
  api: {
    v1: {
      tickets: {
        ":id": {
          get: Endpoint<unknown, { data: PriorityTicket }>;
          priority: { post: Endpoint<{ priority: TicketPriority }, { data: PriorityTicket }> };
        };
      };
    };
  };
};
const api = contractClient<Routes>().api.v1.tickets;
export async function loadPriorityTicket(id: string): Promise<PriorityTicket> {
  const result = unwrap(await api({ id }).get());
  if (!result) throw new Error("Tiket tidak tersedia.");
  return result.data;
}
export async function setPriority(id: string, priority: TicketPriority): Promise<PriorityTicket> {
  const result = unwrap(await api({ id }).priority.post({ priority }));
  if (!result) throw new Error("Tiket tidak tersedia.");
  return result.data;
}
