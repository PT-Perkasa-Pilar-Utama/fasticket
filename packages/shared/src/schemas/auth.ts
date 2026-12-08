import { type Static, Type } from "@sinclair/typebox";
import {
  EMAIL_PATTERN,
  PASSWORD_MAX_LENGTH,
  PASSWORD_MIN_LENGTH,
  UuidStringSchema,
} from "./common";

export const RegisterInputSchema = Type.Object(
  {
    name: Type.String({ minLength: 2, maxLength: 120 }),
    username: Type.String({ minLength: 3, maxLength: 60 }),
    email: Type.String({ pattern: EMAIL_PATTERN, maxLength: 255 }),
    password: Type.String({ minLength: PASSWORD_MIN_LENGTH, maxLength: PASSWORD_MAX_LENGTH }),
    divisionId: UuidStringSchema,
  },
  { additionalProperties: false },
);
export type RegisterInput = Static<typeof RegisterInputSchema>;

export const LoginInputSchema = Type.Object(
  {
    username: Type.String({ minLength: 1, maxLength: 60 }),
    password: Type.String({ minLength: 1, maxLength: PASSWORD_MAX_LENGTH }),
  },
  { additionalProperties: false },
);
export type LoginInput = Static<typeof LoginInputSchema>;

export interface AuthMeDto {
  id: string;
  username: string;
  name: string;
  email: string;
  role: { id: string; name: string };
  division: { id: string; name: string };
  permissions: string[];
}
