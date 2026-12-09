import {
  type LoginInput,
  LoginInputSchema,
  type RegisterInput,
  RegisterInputSchema,
} from "@fasticket/shared";
import type { TSchema } from "@sinclair/typebox";
import { Value } from "@sinclair/typebox/value";
import { COPY, type FieldName } from "./copy";

export type FieldErrors = Partial<Record<FieldName, string>>;

export interface LoginValues {
  username: string;
  password: string;
}

export interface RegisterValues extends LoginValues {
  name: string;
  email: string;
  confirmPassword: string;
  divisionId: string;
}

export function toLoginInput(values: LoginValues): LoginInput {
  return { username: values.username.trim(), password: values.password };
}

export function toRegisterInput(values: RegisterValues): RegisterInput {
  return {
    name: values.name.trim(),
    username: values.username.trim(),
    email: values.email.trim(),
    password: values.password,
    divisionId: values.divisionId,
  };
}

// The shared TypeBox schema is the single source; the backend validates the same rules again.
function schemaErrors(schema: TSchema, input: Record<string, string>): FieldErrors {
  const errors: FieldErrors = {};
  for (const issue of Value.Errors(schema, input)) {
    const field = issue.path.slice(1);
    if (!(field in COPY.invalid)) continue;
    const name = field as FieldName;
    if (errors[name]) continue;
    // The division id format is checked by the API; the form only requires a selection.
    if (name === "divisionId" && input[name] !== "") continue;
    errors[name] = input[name] === "" ? COPY.required(name) : COPY.invalid[name];
  }
  return errors;
}

export function validateLogin(values: LoginValues): FieldErrors {
  return schemaErrors(LoginInputSchema, toLoginInput(values));
}

export function validateRegister(values: RegisterValues): FieldErrors {
  const errors = schemaErrors(RegisterInputSchema, toRegisterInput(values));
  if (values.confirmPassword === "") {
    errors.confirmPassword = COPY.required("confirmPassword");
  } else if (values.confirmPassword !== values.password) {
    errors.confirmPassword = COPY.invalid.confirmPassword;
  }
  return errors;
}
