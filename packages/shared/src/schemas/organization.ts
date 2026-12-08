import { type Static, Type } from "@sinclair/typebox";
import { IsoDateStringSchema, MAX_PAGE_SIZE, SortOrderSchema, UuidStringSchema } from "./common";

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

export const PROJECT_SORT_FIELDS = ["name", "startDate", "createdAt"] as const;
export type ProjectSortField = (typeof PROJECT_SORT_FIELDS)[number];

export const ProjectSortFieldSchema = Type.Union([
  Type.Literal("name"),
  Type.Literal("startDate"),
  Type.Literal("createdAt"),
]);

export const ProjectDtoSchema = Type.Object({
  id: UuidStringSchema,
  name: Type.String(),
  startDate: IsoDateStringSchema,
  endDate: Type.Union([IsoDateStringSchema, Type.Null()]),
  createdAt: Type.String(),
  updatedAt: Type.String(),
});
export type ProjectDto = Static<typeof ProjectDtoSchema>;

export const ListProjectsQuerySchema = Type.Object(
  {
    q: Type.Optional(Type.String({ minLength: 1, maxLength: 160 })),
    page: Type.Optional(Type.Integer({ minimum: 1 })),
    pageSize: Type.Optional(Type.Integer({ minimum: 1, maximum: MAX_PAGE_SIZE })),
    sort: Type.Optional(ProjectSortFieldSchema),
    order: Type.Optional(SortOrderSchema),
  },
  { additionalProperties: false },
);
export type ListProjectsQuery = Static<typeof ListProjectsQuerySchema>;

export const CreateProjectInputSchema = Type.Object(
  {
    name: Type.String({ minLength: 2, maxLength: 160 }),
    startDate: IsoDateStringSchema,
    endDate: Type.Optional(Type.Union([IsoDateStringSchema, Type.Null()])),
  },
  { additionalProperties: false },
);
export type CreateProjectInput = Static<typeof CreateProjectInputSchema>;

export const UpdateProjectInputSchema = Type.Object(
  {
    name: Type.Optional(Type.String({ minLength: 2, maxLength: 160 })),
    startDate: Type.Optional(IsoDateStringSchema),
    endDate: Type.Optional(Type.Union([IsoDateStringSchema, Type.Null()])),
  },
  { additionalProperties: false },
);
export type UpdateProjectInput = Static<typeof UpdateProjectInputSchema>;

export const CATEGORY_SORT_FIELDS = ["name", "createdAt"] as const;
export type CategorySortField = (typeof CATEGORY_SORT_FIELDS)[number];

export const CategorySortFieldSchema = Type.Union([
  Type.Literal("name"),
  Type.Literal("createdAt"),
]);

export const CategoryDtoSchema = Type.Object({
  id: UuidStringSchema,
  name: Type.String(),
  createdAt: Type.String(),
  updatedAt: Type.String(),
});
export type CategoryDto = Static<typeof CategoryDtoSchema>;

export const ListCategoriesQuerySchema = Type.Object(
  {
    q: Type.Optional(Type.String({ minLength: 1, maxLength: 160 })),
    page: Type.Optional(Type.Integer({ minimum: 1 })),
    pageSize: Type.Optional(Type.Integer({ minimum: 1, maximum: MAX_PAGE_SIZE })),
    sort: Type.Optional(CategorySortFieldSchema),
    order: Type.Optional(SortOrderSchema),
  },
  { additionalProperties: false },
);
export type ListCategoriesQuery = Static<typeof ListCategoriesQuerySchema>;

export const CreateCategoryInputSchema = Type.Object(
  {
    name: Type.String({ minLength: 2, maxLength: 160 }),
  },
  { additionalProperties: false },
);
export type CreateCategoryInput = Static<typeof CreateCategoryInputSchema>;

export const UpdateCategoryInputSchema = Type.Object(
  {
    name: Type.String({ minLength: 2, maxLength: 160 }),
  },
  { additionalProperties: false },
);
export type UpdateCategoryInput = Static<typeof UpdateCategoryInputSchema>;
