import { Type } from "@sinclair/typebox";
import { contractClient, type Endpoint, unwrap } from "../../lib/client";
import type { Collection } from "../../lib/resources";
export interface Comment {
  id: string;
  ticketId: string;
  body: string;
  author: { id: string; name: string; username: string };
  createdAt: string;
}
export const CommentInput = Type.Object({ body: Type.String({ minLength: 1, maxLength: 5000 }) });
type Routes = {
  api: {
    v1: {
      tickets: {
        ":id": {
          comments: {
            get: Endpoint<unknown, Collection<Comment>>;
            post: Endpoint<{ body: string }, { data: Comment }>;
          };
        };
      };
    };
  };
};
const api = contractClient<Routes>().api.v1.tickets;
export async function listComments(id: string, page: number): Promise<Collection<Comment>> {
  const result = unwrap(
    await api({ id }).comments.get({ query: { page, pageSize: 20, order: "asc" } }),
  );
  if (!result) throw new Error("Komentar tidak tersedia.");
  return result;
}
export async function addComment(id: string, body: string): Promise<Comment> {
  const result = unwrap(await api({ id }).comments.post({ body }));
  if (!result) throw new Error("Komentar tidak tersedia.");
  return result.data;
}
