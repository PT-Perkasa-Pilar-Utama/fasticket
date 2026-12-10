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
type CommentEndpoint<Body, Data> = Omit<Endpoint<Body, Data>, "response"> & {
  response: Omit<Endpoint<Body, Data>["response"], 204>;
};
type Routes = {
  api: {
    v1: {
      tickets: {
        ":id": {
          comments: {
            get: CommentEndpoint<unknown, Collection<Comment>>;
            post: CommentEndpoint<{ body: string }, { data: Comment }>;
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
  return result;
}
export async function addComment(id: string, body: string): Promise<Comment> {
  const result = unwrap(await api({ id }).comments.post({ body }));
  return result.data;
}
