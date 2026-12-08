import type { TicketStatus } from "@fasticket/shared";
import { type Static, Type } from "@sinclair/typebox";
import { contractClient, type Endpoint, unwrap } from "../../lib/client";
import type { Collection } from "../../lib/resources";
import { getSession } from "../../lib/session";
import { canCreateTicket } from "./access";
export const TicketInput = Type.Object({
  title: Type.String({ minLength: 3, maxLength: 200 }),
  description: Type.String({ minLength: 1, maxLength: 10000 }),
  categoryId: Type.String({ minLength: 1 }),
  destinationDivisionId: Type.String({ minLength: 1 }),
  projectId: Type.Optional(Type.String()),
});
export type Input = Static<typeof TicketInput>;
export interface CreatedTicket {
  id: string;
  code: string;
  title: string;
}
export interface TicketRow extends CreatedTicket {
  category: { id: string; name: string };
  status: TicketStatus;
  createdAt: string;
}
export interface TicketFilters {
  q?: string;
  status?: string;
  categoryId?: string;
  sort?: string;
  order?: string;
}
type Routes = {
  api: {
    v1: {
      tickets: {
        get: Endpoint<unknown, Collection<TicketRow>>;
        post: Endpoint<Input & { attachments: File[] }, { data: CreatedTicket }>;
      };
    };
  };
};
export async function listTickets(
  page: number,
  filters: TicketFilters = {},
): Promise<Collection<TicketRow>> {
  const result = unwrap(
    await contractClient<Routes>().api.v1.tickets.get({
      query: {
        page,
        pageSize: 6,
        ...filters,
        status: filters.status || undefined,
        categoryId: filters.categoryId || undefined,
        sort: filters.sort || undefined,
      },
    }),
  );
  if (!result) throw new Error("Data tiket tidak tersedia.");
  return result;
}
export async function createTicket(input: Input, attachments: File[]): Promise<CreatedTicket> {
  if (!canCreateTicket(await getSession()))
    throw new Error("Anda tidak memiliki akses untuk menambahkan tiket.");
  const body = new FormData();
  for (const [key, value] of Object.entries(input))
    if (value !== undefined) body.append(key, value);
  for (const file of attachments) body.append("attachments", file);
  const tickets = contractClient<Routes>(body).api.v1.tickets;
  const result = unwrap(await tickets.post({ ...input, attachments }));
  if (!result) throw new Error("Respons tiket tidak tersedia.");
  return result.data;
}
