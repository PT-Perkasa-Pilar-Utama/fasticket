import { type Static, Type } from "@sinclair/typebox";
import {
  EMAIL_PATTERN,
  MAX_PAGE_SIZE,
  PASSWORD_MAX_LENGTH,
  PASSWORD_MIN_LENGTH,
  SortOrderSchema,
  UuidStringSchema,
} from "./common";

export const USER_SORT_FIELDS = ["username", "name", "createdAt"] as const;
export type UserSortField = (typeof USER_SORT_FIELDS)[number];

export const UserSortFieldSchema = Type.Union([
  Type.Literal("username"),
  Type.Literal("name"),
  Type.Literal("createdAt"),
]);

export const UserSummaryRefSchema = Type.Object({
  id: UuidStringSchema,
  name: Type.String(),
});

export const UserDtoSchema = Type.Object({
  id: UuidStringSchema,
  username: Type.String(),
  name: Type.String(),
  email: Type.String(),
  division: UserSummaryRefSchema,
  role: UserSummaryRefSchema,
  isActive: Type.Boolean(),
  createdAt: Type.String(),
  updatedAt: Type.String(),
});
export type UserDto = Static<typeof UserDtoSchema>;

export const ListUsersQuerySchema = Type.Object(
  {
    q: Type.Optional(Type.String({ minLength: 1, maxLength: 120 })),
    roleId: Type.Optional(UuidStringSchema),
    divisionId: Type.Optional(UuidStringSchema),
    isActive: Type.Optional(Type.Boolean()),
    page: Type.Optional(Type.Integer({ minimum: 1 })),
    pageSize: Type.Optional(Type.Integer({ minimum: 1, maximum: MAX_PAGE_SIZE })),
    sort: Type.Optional(UserSortFieldSchema),
    order: Type.Optional(SortOrderSchema),
  },
  { additionalProperties: false },
);
export type ListUsersQuery = Static<typeof ListUsersQuerySchema>;

export const CreateUserInputSchema = Type.Object(
  {
    username: Type.String({ minLength: 1, maxLength: 60 }),
    name: Type.String({ minLength: 1, maxLength: 120 }),
    email: Type.String({ pattern: EMAIL_PATTERN, maxLength: 255 }),
    password: Type.String({ minLength: PASSWORD_MIN_LENGTH, maxLength: PASSWORD_MAX_LENGTH }),
    divisionId: UuidStringSchema,
    roleId: Type.Optional(UuidStringSchema),
  },
  { additionalProperties: false },
);
export type CreateUserInput = Static<typeof CreateUserInputSchema>;

export const UpdateUserInputSchema = Type.Object(
  {
    username: Type.Optional(Type.String({ minLength: 1, maxLength: 60 })),
    name: Type.Optional(Type.String({ minLength: 1, maxLength: 120 })),
    email: Type.Optional(Type.String({ pattern: EMAIL_PATTERN, maxLength: 255 })),
    divisionId: Type.Optional(UuidStringSchema),
    roleId: Type.Optional(UuidStringSchema),
    isActive: Type.Optional(Type.Boolean()),
  },
  { additionalProperties: false },
);
export type UpdateUserInput = Static<typeof UpdateUserInputSchema>;
