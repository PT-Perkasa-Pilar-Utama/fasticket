import { type Static, Type } from "@sinclair/typebox";
import { MAX_PAGE_SIZE, SortOrderSchema, UuidStringSchema } from "./common";

export const DIVISION_SORT_FIELDS = ["name", "createdAt"] as const;
export type DivisionSortField = (typeof DIVISION_SORT_FIELDS)[number];

export const DivisionSortFieldSchema = Type.Union([
  Type.Literal("name"),
  Type.Literal("createdAt"),
]);

export const DivisionDtoSchema = Type.Object({
  id: UuidStringSchema,
  name: Type.String(),
  createdAt: Type.String(),
  updatedAt: Type.String(),
});
export type DivisionDto = Static<typeof DivisionDtoSchema>;

export const ListDivisionsQuerySchema = Type.Object(
  {
    q: Type.Optional(Type.String({ minLength: 1, maxLength: 120 })),
    page: Type.Optional(Type.Integer({ minimum: 1 })),
    pageSize: Type.Optional(Type.Integer({ minimum: 1, maximum: MAX_PAGE_SIZE })),
    sort: Type.Optional(DivisionSortFieldSchema),
    order: Type.Optional(SortOrderSchema),
  },
  { additionalProperties: false },
);
export type ListDivisionsQuery = Static<typeof ListDivisionsQuerySchema>;

export const CreateDivisionInputSchema = Type.Object(
  {
    name: Type.String({ minLength: 2, maxLength: 120 }),
  },
  { additionalProperties: false },
);
export type CreateDivisionInput = Static<typeof CreateDivisionInputSchema>;

export const UpdateDivisionInputSchema = Type.Object(
  {
    name: Type.String({ minLength: 2, maxLength: 120 }),
  },
  { additionalProperties: false },
);
export type UpdateDivisionInput = Static<typeof UpdateDivisionInputSchema>;
