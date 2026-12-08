import { type Static, Type } from "@sinclair/typebox";
import { contractClient, unwrap } from "../../lib/client";
import { collectPages, type Resource } from "../../lib/resources";
export const InputSchema = Type.Object({
  username: Type.String({ minLength: 1 }),
  name: Type.String({ minLength: 1 }),
  email: Type.String({ pattern: "^[^@\\s]+@[^@\\s]+\\.[^@\\s]+$" }),
  password: Type.Optional(Type.String({ minLength: 8, maxLength: 128 })),
  divisionId: Type.String({ minLength: 1 }),
  roleId: Type.Optional(Type.String()),
});
export type Input = Static<typeof InputSchema>;
export interface User {
  id: string;
  username: string;
  name: string;
  email: string;
  division: { id: string; name: string };
  role: { id: string; name: string };
  isActive: boolean;
}
const users = contractClient<{ api: { v1: { users: Resource<User, Input> } } }>().api.v1.users;
export async function listUsers(): Promise<User[]> {
  return collectPages(async (page) => unwrap(await users.get({ query: { page, pageSize: 100 } })));
}
export async function saveUser(input: Input, id?: string): Promise<void> {
  if (id) {
    unwrap(await users({ id }).patch(input));
    return;
  }
  if (!input.password) throw new Error("Password is Required");
  unwrap(await users.post({ ...input, password: input.password }));
}
export async function deleteUser(id: string): Promise<void> {
  const result = await users({ id }).delete();
  if (result.error) unwrap(result);
}
