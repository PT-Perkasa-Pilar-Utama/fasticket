import { type Static, Type } from "@sinclair/typebox";
import { contractClient, type Endpoint, unwrap } from "../../lib/client";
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
type Routes = {
  api: {
    v1: { tickets: { post: Endpoint<Input & { attachments: File[] }, { data: CreatedTicket }> } };
  };
};
export async function createTicket(input: Input, attachments: File[]): Promise<CreatedTicket> {
  const body = new FormData();
  for (const [key, value] of Object.entries(input))
    if (value !== undefined) body.append(key, value);
  for (const file of attachments) body.append("attachments", file);
  const tickets = contractClient<Routes>(body).api.v1.tickets;
  const result = unwrap(await tickets.post({ ...input, attachments }));
  if (!result) throw new Error("Respons tiket tidak tersedia.");
  return result.data;
}
