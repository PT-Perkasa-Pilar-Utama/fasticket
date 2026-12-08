import { type Static, Type } from "@sinclair/typebox";
import { MAX_PAGE_SIZE, SortOrderSchema, UuidStringSchema } from "./common";

export const ROLE_SORT_FIELDS = ["name", "createdAt"] as const;
export type RoleSortField = (typeof ROLE_SORT_FIELDS)[number];

export const RoleSortFieldSchema = Type.Union([Type.Literal("name"), Type.Literal("createdAt")]);

export const RoleDtoSchema = Type.Object({
  id: UuidStringSchema,
  name: Type.String(),
  description: Type.Union([Type.String(), Type.Null()]),
  isSystem: Type.Boolean(),
  permissionKeys: Type.Array(Type.String()),
  userCount: Type.Integer(),
  createdAt: Type.String(),
  updatedAt: Type.String(),
});
export type RoleDto = Static<typeof RoleDtoSchema>;

export const PermissionGroupDtoSchema = Type.Object({
  module: Type.String(),
  actions: Type.Array(Type.String()),
});
export type PermissionGroupDto = Static<typeof PermissionGroupDtoSchema>;

export const ListRolesQuerySchema = Type.Object(
  {
    q: Type.Optional(Type.String({ minLength: 1, maxLength: 80 })),
    page: Type.Optional(Type.Integer({ minimum: 1 })),
    pageSize: Type.Optional(Type.Integer({ minimum: 1, maximum: MAX_PAGE_SIZE })),
    sort: Type.Optional(RoleSortFieldSchema),
    order: Type.Optional(SortOrderSchema),
  },
  { additionalProperties: false },
);
export type ListRolesQuery = Static<typeof ListRolesQuerySchema>;

export const CreateRoleInputSchema = Type.Object(
  {
    name: Type.String({ minLength: 2, maxLength: 80 }),
    description: Type.Optional(Type.Union([Type.String({ maxLength: 500 }), Type.Null()])),
    permissionKeys: Type.Array(Type.String()),
  },
  { additionalProperties: false },
);
export type CreateRoleInput = Static<typeof CreateRoleInputSchema>;

export const UpdateRoleInputSchema = Type.Object(
  {
    name: Type.Optional(Type.String({ minLength: 2, maxLength: 80 })),
    description: Type.Optional(Type.Union([Type.String({ maxLength: 500 }), Type.Null()])),
  },
  { additionalProperties: false },
);
export type UpdateRoleInput = Static<typeof UpdateRoleInputSchema>;

export const SetRolePermissionsInputSchema = Type.Object(
  {
    permissionKeys: Type.Array(Type.String()),
  },
  { additionalProperties: false },
);
export type SetRolePermissionsInput = Static<typeof SetRolePermissionsInputSchema>;
