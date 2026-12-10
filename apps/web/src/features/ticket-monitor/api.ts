import type { TicketStatus } from "@fasticket/shared";
import { contractClient, type Endpoint, unwrap } from "../../lib/client";
export interface TicketMonitor {
  code: string;
  title: string;
  status: TicketStatus;
  category: { id: string; name: string };
  fromDivision: { id: string; name: string };
  toDivision: { id: string; name: string };
  lastUpdatedAt: string;
}
type Routes = {
  api: {
    v1: {
      tickets: { "by-code": { ":code": { get: Endpoint<unknown, { data: TicketMonitor }> } } };
    };
  };
};
export async function monitorTicket(code: string): Promise<TicketMonitor> {
  const result = unwrap(await contractClient<Routes>().api.v1.tickets["by-code"]({ code }).get());
  if (!result) throw new Error("Tiket tidak tersedia.");
  return result.data;
}
