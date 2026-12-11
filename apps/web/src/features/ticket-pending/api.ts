import { contractClient, type Endpoint, unwrap } from "../../lib/client";
import type { TicketDetail } from "../ticket-detail/api";
import type { PendingInput } from "./rules";

type Routes = {
  api: {
    v1: {
      tickets: {
        ":id": {
          pending: { post: Endpoint<PendingInput, { data: TicketDetail }> };
          resume: { post: Endpoint<unknown, { data: TicketDetail }> };
        };
      };
    };
  };
};
const api = () => contractClient<Routes>().api.v1;

export async function markPending(id: string, input: PendingInput): Promise<TicketDetail> {
  const result = unwrap(await api().tickets({ id }).pending.post(input));
  if (!result) throw new Error("Tiket tidak tersedia.");
  return result.data;
}
export async function resumeTicket(id: string): Promise<TicketDetail> {
  const result = unwrap(await api().tickets({ id }).resume.post());
  if (!result) throw new Error("Tiket tidak tersedia.");
  return result.data;
}
