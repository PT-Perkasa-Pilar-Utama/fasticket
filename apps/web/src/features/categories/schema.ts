import { type Static, Type } from "@sinclair/typebox";

export const CategoryInput = Type.Object({
  name: Type.String({ minLength: 2, maxLength: 160 }),
});

export type Input = Static<typeof CategoryInput>;

export interface Category extends Input {
  id: string;
  createdAt?: string;
  updatedAt?: string;
}
