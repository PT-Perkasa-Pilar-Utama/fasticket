import { contractClient, type Endpoint, unwrap } from "../../lib/client";
import type { TicketDetail } from "../ticket-detail/api";

type Routes = {
  api: {
    v1: {
      tickets: {
        ":id": { confirm: { post: Endpoint<{ completed: boolean }, { data: TicketDetail }> } };
      };
    };
  };
};
export async function confirmTicket(id: string, completed: boolean): Promise<TicketDetail> {
  const result = unwrap(
    await contractClient<Routes>().api.v1.tickets({ id }).confirm.post({ completed }),
  );
  if (!result) throw new Error("Tiket tidak tersedia.");
  return result.data;
}
