import type { AssignTicketInput, TicketAssigneeOption } from "@fasticket/shared";
import { contractClient, type Endpoint, unwrap } from "../../lib/client";
import type { TicketDetail } from "../ticket-detail/api";

type Routes = {
  api: {
    v1: {
      tickets: {
        ":id": {
          assignees: { get: Endpoint<unknown, { data: TicketAssigneeOption[] }> };
          assign: { post: Endpoint<AssignTicketInput, { data: TicketDetail }> };
        };
      };
    };
  };
};

const tickets = contractClient<Routes>().api.v1.tickets;

export async function listAgents(ticketId: string): Promise<TicketAssigneeOption[]> {
  const result = unwrap(await tickets({ id: ticketId }).assignees.get());
  return result?.data ?? [];
}

export async function assignTicket(id: string, assigneeId: string): Promise<TicketDetail> {
  const result = unwrap(await tickets({ id }).assign.post({ assigneeId }));
  if (!result) throw new Error("Tiket tidak tersedia.");
  return result.data;
}
