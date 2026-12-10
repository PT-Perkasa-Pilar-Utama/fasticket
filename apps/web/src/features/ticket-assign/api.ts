import type { AssignTicketInput } from "@fasticket/shared";
import { contractClient, type Endpoint, unwrap } from "../../lib/client";
import { collectPages } from "../../lib/resources";
import type { TicketDetail } from "../ticket-detail/api";
import { pickAgents } from "./rules";

type Routes = {
  api: {
    v1: {
      tickets: {
        ":id": {
          assign: { post: Endpoint<AssignTicketInput, { data: TicketDetail }> };
        };
      };
    };
  };
};
const tickets = contractClient<Routes>().api.v1.tickets;
const users = contractClient<unknown>().api.v1.users;

export async function listAgents(divisionId: string): Promise<{ id: string; name: string }[]> {
  const rows = await collectPages(async (page) =>
    unwrap(await users.get({ query: { divisionId, page, pageSize: 100 } })),
  );
  return pickAgents(rows);
}

export async function assignTicket(id: string, assigneeId: string): Promise<TicketDetail> {
  const result = unwrap(await tickets({ id }).assign.post({ assigneeId }));
  if (!result) throw new Error("Tiket tidak tersedia.");
  return result.data;
}
