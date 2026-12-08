import { Type, type Static } from "@sinclair/typebox";
import { contractClient, type Endpoint, unwrap } from "../../lib/client";
import type { Resource } from "../../lib/resources";
export const RoleInput = Type.Object({ name: Type.String({ minLength: 2, maxLength: 80 }), description: Type.String(), permissionKeys: Type.Array(Type.String()) });
export type Input = Static<typeof RoleInput>;
export interface Role extends Input { id: string; isSystem: boolean; userCount: number; createdAt: string }
type Routes = { api: { v1: { roles: Resource<Role, Input> & { ":id": { permissions: { put: Endpoint<{ permissionKeys: string[] }, { data: Role }> } } }; permissions: { get: Endpoint<unknown, { data: { module: string; actions: string[] }[] }> } } } };
const client = contractClient<Routes>().api.v1;
export async function listRoles(): Promise<Role[]> { const result=unwrap(await client.roles.get({query:{pageSize:100}})); if(!result) throw new Error("Data role tidak tersedia."); return result.data; }
export async function listPermissions(): Promise<{ module: string; actions: string[] }[]> { const result=unwrap(await client.permissions.get()); if(!result) throw new Error("Permission tidak tersedia."); return result.data; }
export async function saveRole(input: Input, role?: Role): Promise<void> {
  if(!role) { unwrap(await client.roles.post(input)); return; }
  unwrap(await client.roles({id:role.id}).patch({description:input.description,...(!role.isSystem ? {name:input.name} : {})}));
  unwrap(await client.roles({id:role.id}).permissions.put({permissionKeys:input.permissionKeys}));
}
export async function deleteRole(id: string): Promise<void> { const result=await client.roles({id}).delete(); if(result.error) unwrap(result); }
