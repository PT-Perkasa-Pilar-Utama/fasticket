import { type Static, Type } from "@sinclair/typebox";
import { SortOrderSchema, UuidStringSchema } from "./common";

export const TICKET_LIST_PAGE_SIZE = 6;
export const TICKET_SEARCH_MAX_LENGTH = 120;
export const TICKET_ASSIGNEE_OPTIONS_MAX = 100;

export const PENDING_RANGES = ["Hours", "Days", "Weeks"] as const;
export type PendingRange = (typeof PENDING_RANGES)[number];

export const TICKET_SORT_FIELDS = ["createdAt", "updatedAt", "priority", "status"] as const;
export type TicketSortField = (typeof TICKET_SORT_FIELDS)[number];

export const TicketStatusSchema = Type.Union([
  Type.Literal("Open"),
  Type.Literal("Acknowledged"),
  Type.Literal("In Progress"),
  Type.Literal("Pending"),
  Type.Literal("Fixed"),
  Type.Literal("Done"),
]);

export const TicketPrioritySchema = Type.Union([
  Type.Literal("Low"),
  Type.Literal("Medium"),
  Type.Literal("High"),
  Type.Literal("Urgent"),
]);

export const PendingRangeSchema = Type.Union([
  Type.Literal("Hours"),
  Type.Literal("Days"),
  Type.Literal("Weeks"),
]);

export const TicketSortFieldSchema = Type.Union([
  Type.Literal("createdAt"),
  Type.Literal("updatedAt"),
  Type.Literal("priority"),
  Type.Literal("status"),
]);

export const TicketEntityRefSchema = Type.Object({
  id: UuidStringSchema,
  name: Type.String(),
});

export const TicketUserRefSchema = Type.Object({
  id: UuidStringSchema,
  name: Type.String(),
  username: Type.String(),
});

export const TicketPendingInfoSchema = Type.Object({
  estimate: Type.Integer(),
  range: PendingRangeSchema,
  reason: Type.String(),
  pendingAt: Type.String(),
});

export const TicketAttachmentSummarySchema = Type.Object({
  id: UuidStringSchema,
  originalName: Type.String(),
  mimeType: Type.String(),
  sizeBytes: Type.Integer(),
});
export type TicketAttachmentSummary = Static<typeof TicketAttachmentSummarySchema>;

export const TicketDtoSchema = Type.Object({
  id: UuidStringSchema,
  code: Type.String(),
  title: Type.String(),
  description: Type.String(),
  status: TicketStatusSchema,
  priority: TicketPrioritySchema,
  category: TicketEntityRefSchema,
  project: Type.Union([TicketEntityRefSchema, Type.Null()]),
  destinationDivision: TicketEntityRefSchema,
  createdBy: TicketUserRefSchema,
  assignee: Type.Union([TicketUserRefSchema, Type.Null()]),
  pending: Type.Union([TicketPendingInfoSchema, Type.Null()]),
  attachmentCount: Type.Integer(),
  attachments: Type.Optional(Type.Array(TicketAttachmentSummarySchema)),
  commentCount: Type.Integer(),
  acknowledgedAt: Type.Union([Type.String(), Type.Null()]),
  fixedAt: Type.Union([Type.String(), Type.Null()]),
  doneAt: Type.Union([Type.String(), Type.Null()]),
  createdAt: Type.String(),
  updatedAt: Type.String(),
});
export type TicketDto = Static<typeof TicketDtoSchema>;

export const ListTicketsQuerySchema = Type.Object(
  {
    q: Type.Optional(Type.String({ maxLength: TICKET_SEARCH_MAX_LENGTH })),
    status: Type.Optional(TicketStatusSchema),
    categoryId: Type.Optional(UuidStringSchema),
    divisionId: Type.Optional(UuidStringSchema),
    priority: Type.Optional(TicketPrioritySchema),
    sort: Type.Optional(TicketSortFieldSchema),
    order: Type.Optional(SortOrderSchema),
    page: Type.Optional(Type.Integer({ minimum: 1 })),
    pageSize: Type.Optional(Type.Literal(TICKET_LIST_PAGE_SIZE)),
  },
  { additionalProperties: false },
);
export type ListTicketsQuery = Static<typeof ListTicketsQuerySchema>;

export const SetTicketPriorityInputSchema = Type.Object(
  {
    priority: TicketPrioritySchema,
  },
  { additionalProperties: false },
);
export type SetTicketPriorityInput = Static<typeof SetTicketPriorityInputSchema>;

export const AssignTicketInputSchema = Type.Object(
  {
    assigneeId: UuidStringSchema,
  },
  { additionalProperties: false },
);
export type AssignTicketInput = Static<typeof AssignTicketInputSchema>;

export const TICKET_CODE_PATTERN = "^[Tt][Kk][Tt]-\\d{8}-\\d{4}$";

export const TicketCodeParamSchema = Type.Object(
  {
    code: Type.String({ pattern: TICKET_CODE_PATTERN }),
  },
  { additionalProperties: false },
);
export type TicketCodeParam = Static<typeof TicketCodeParamSchema>;

export const TicketStatusMonitorDtoSchema = Type.Object({
  code: Type.String(),
  title: Type.String(),
  status: TicketStatusSchema,
  category: TicketEntityRefSchema,
  fromDivision: TicketEntityRefSchema,
  toDivision: TicketEntityRefSchema,
  lastUpdatedAt: Type.String(),
});
export type TicketStatusMonitorDto = Static<typeof TicketStatusMonitorDtoSchema>;

export const TicketAssigneeOptionSchema = Type.Object({
  id: UuidStringSchema,
  name: Type.String(),
});
export type TicketAssigneeOption = Static<typeof TicketAssigneeOptionSchema>;

export const TicketOptionItemSchema = Type.Object({
  id: UuidStringSchema,
  name: Type.String(),
});
export type TicketOptionItem = Static<typeof TicketOptionItemSchema>;

export interface TicketOptionsQuery {
  page?: number;
  pageSize?: number;
}
