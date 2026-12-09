import { RequestError, responseFields } from "../../lib/response-errors";
import { COPY, type FieldName, LABELS } from "./copy";
import type { FieldErrors } from "./schema";

const FIELD_NAMES = Object.keys(LABELS) as FieldName[];

export function loginFailureMessage(error: unknown): string {
  if (!(error instanceof RequestError)) return COPY.generic;
  return error.code === "INVALID_CREDENTIALS" ? COPY.invalidCredentials : error.message;
}

export function registerFailure(error: unknown): { fields: FieldErrors; banner: string } {
  if (!(error instanceof RequestError)) return { fields: {}, banner: COPY.generic };
  const server = responseFields(error);
  if (error.code === "DUPLICATE_USERNAME") server.username = error.message;
  if (error.code === "DUPLICATE_EMAIL") server.email = error.message;
  const fields: FieldErrors = {};
  for (const name of FIELD_NAMES) {
    const text = server[name];
    if (text) fields[name] = text;
  }
  return { fields, banner: Object.keys(fields).length > 0 ? "" : error.message };
}
