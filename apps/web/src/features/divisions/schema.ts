import { type Static, Type } from "@sinclair/typebox";

export const DivisionInput = Type.Object({
  name: Type.String({ minLength: 2, maxLength: 120 }),
});

export type Input = Static<typeof DivisionInput>;

export interface Division extends Input {
  id: string;
  createdAt?: string;
  updatedAt?: string;
}
