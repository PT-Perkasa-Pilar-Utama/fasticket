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
type LookupEndpoint = Endpoint<unknown, { data: TicketMonitor }>;
type LookupGet = Omit<LookupEndpoint, "response"> & {
  response: Omit<LookupEndpoint["response"], 201 | 204>;
};
type Routes = {
  api: {
    v1: {
      tickets: { "by-code": { ":code": { get: LookupGet } } };
    };
  };
};
const api = contractClient<Routes>().api.v1.tickets["by-code"];
export async function monitorTicket(code: string): Promise<TicketMonitor> {
  const result = unwrap(await api({ code }).get());
  return result.data;
}
