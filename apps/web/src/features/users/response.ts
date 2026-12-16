import { ERROR_CODES } from "@fasticket/shared";
import { message } from "../../lib/client";
import { RequestError, responseFields } from "../../lib/response-errors";

export function userFailure(error: unknown): {
  fields: Record<string, string>;
  summary: string;
  duplicate?: "username" | "email";
} {
  if (error instanceof RequestError) {
    if (error.code === ERROR_CODES.DUPLICATE_USERNAME)
      return {
        fields: { username: "Username was already existed" },
        summary: "",
        duplicate: "username",
      };
    if (error.code === ERROR_CODES.DUPLICATE_EMAIL)
      return { fields: { email: "Email was already existed" }, summary: "", duplicate: "email" };
  }
  const fields = responseFields(error);
  return { fields, summary: Object.keys(fields).length ? "" : message(error) };
}
