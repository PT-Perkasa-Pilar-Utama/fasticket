import { type Static, Type } from "@sinclair/typebox";

export const ConfirmTicketInputSchema = Type.Object(
  {
    completed: Type.Boolean(),
  },
  { additionalProperties: false },
);
export type ConfirmTicketInput = Static<typeof ConfirmTicketInputSchema>;
