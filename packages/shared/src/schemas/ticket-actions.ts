import { type Static, Type } from "@sinclair/typebox";
import { SortOrderSchema, UuidStringSchema } from "./common";
import { PendingRangeSchema, TicketUserRefSchema } from "./tickets";

export const TicketCommentDtoSchema = Type.Object({
  id: UuidStringSchema,
  ticketId: UuidStringSchema,
  body: Type.String(),
  author: TicketUserRefSchema,
  createdAt: Type.String(),
});
export type TicketCommentDto = Static<typeof TicketCommentDtoSchema>;

export const CreateTicketCommentInputSchema = Type.Object(
  {
    body: Type.String({ minLength: 1, maxLength: 5000 }),
  },
  { additionalProperties: false },
);
export type CreateTicketCommentInput = Static<typeof CreateTicketCommentInputSchema>;

export const ListTicketCommentsQuerySchema = Type.Object(
  {
    page: Type.Optional(Type.Integer({ minimum: 1 })),
    pageSize: Type.Optional(Type.Integer({ minimum: 1, maximum: 100 })),
    order: Type.Optional(SortOrderSchema),
  },
  { additionalProperties: false },
);
export type ListTicketCommentsQuery = Static<typeof ListTicketCommentsQuerySchema>;

export const PendingTicketInputSchema = Type.Object(
  {
    estimate: Type.Integer({ minimum: 1 }),
    range: PendingRangeSchema,
    reason: Type.String({ minLength: 3, maxLength: 1000 }),
  },
  { additionalProperties: false },
);
export type PendingTicketInput = Static<typeof PendingTicketInputSchema>;

export const ConfirmTicketInputSchema = Type.Object(
  {
    completed: Type.Boolean(),
  },
  { additionalProperties: false },
);
export type ConfirmTicketInput = Static<typeof ConfirmTicketInputSchema>;
