import { type Static, Type } from "@sinclair/typebox";
import { contractClient, type Endpoint, unwrap } from "../../lib/client";
import { collectPages, type Resource } from "../../lib/resources";
export const RoleInput = Type.Object({
  name: Type.String({ minLength: 2, maxLength: 80 }),
  description: Type.String(),
  permissionKeys: Type.Array(Type.String()),
});
export type Input = Static<typeof RoleInput>;
export interface Role extends Omit<Input, "description"> {
  description: string | null;
  id: string;
  isSystem: boolean;
  userCount: number;
  createdAt: string;
}
type Routes = {
  api: {
    v1: {
      roles: Resource<Role, Input> & {
        ":id": { permissions: { put: Endpoint<{ permissionKeys: string[] }, { data: Role }> } };
      };
      permissions: { get: Endpoint<unknown, { data: { module: string; actions: string[] }[] }> };
    };
  };
};
const client = contractClient<Routes>().api.v1;
export async function listRoles(): Promise<Role[]> {
  return collectPages(async (page) =>
    unwrap(await client.roles.get({ query: { page, pageSize: 100 } })),
  );
}
export async function listPermissions(): Promise<{ module: string; actions: string[] }[]> {
  const result = unwrap(await client.permissions.get());
  if (!result) throw new Error("Permission tidak tersedia.");
  return result.data;
}
export async function saveRole(input: Input, role?: Role): Promise<boolean> {
  if (!role) {
    unwrap(await client.roles.post(input));
    return false;
  }
  unwrap(
    await client
      .roles({ id: role.id })
      .patch({ description: input.description, ...(!role.isSystem ? { name: input.name } : {}) }),
  );
  const selected = new Set(input.permissionKeys);
  const permissionsChanged =
    selected.size !== role.permissionKeys.length ||
    role.permissionKeys.some((key) => !selected.has(key));
  if (permissionsChanged) {
    unwrap(
      await client.roles({ id: role.id }).permissions.put({ permissionKeys: input.permissionKeys }),
    );
  }
  return permissionsChanged;
}
export async function deleteRole(id: string): Promise<void> {
  const result = await client.roles({ id }).delete();
  if (result.error) unwrap(result);
}
