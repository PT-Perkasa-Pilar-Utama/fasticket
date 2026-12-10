import { contractClient, type Endpoint, unwrap } from "../../lib/client";
import type { TicketDetail } from "../ticket-detail/api";

type Routes = {
  api: {
    v1: { tickets: { ":id": { fixed: { post: Endpoint<unknown, { data: TicketDetail }> } } } };
  };
};
export async function markFixed(id: string): Promise<TicketDetail> {
  const result = unwrap(await contractClient<Routes>().api.v1.tickets({ id }).fixed.post());
  if (!result) throw new Error("Tiket tidak tersedia.");
  return result.data;
}
