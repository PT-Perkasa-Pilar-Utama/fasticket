import type { AssignTicketInput, TicketAssigneeOption } from "@fasticket/shared";
import { contractClient, type Endpoint, unwrap } from "../../lib/client";
import type { TicketDetail } from "../ticket-detail/api";

type JsonEndpoint<Body, Data> = Omit<Endpoint<Body, Data>, "response"> & {
  response: Omit<Endpoint<Body, Data>["response"], 204>;
};

type Routes = {
  api: {
    v1: {
      tickets: {
        ":id": {
          assignees: { get: JsonEndpoint<unknown, { data: TicketAssigneeOption[] }> };
          assign: { post: JsonEndpoint<AssignTicketInput, { data: TicketDetail }> };
        };
      };
    };
  };
};

const tickets = contractClient<Routes>().api.v1.tickets;

export async function listAgents(ticketId: string): Promise<TicketAssigneeOption[]> {
  return unwrap(await tickets({ id: ticketId }).assignees.get()).data;
}

export async function assignTicket(id: string, assigneeId: string): Promise<TicketDetail> {
  return unwrap(await tickets({ id }).assign.post({ assigneeId })).data;
}
