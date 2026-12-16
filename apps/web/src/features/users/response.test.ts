import { ERROR_CODES } from "@fasticket/shared";
import { expect, it } from "vitest";
import { RequestError } from "../../lib/response-errors";
import { userFailure } from "./response";

it.each([
  [ERROR_CODES.DUPLICATE_USERNAME, "username", "Username was already existed"],
  [ERROR_CODES.DUPLICATE_EMAIL, "email", "Email was already existed"],
])("maps %s to one inline Figma error (AC-01.11, AC-01.16)", (code, field, copy) => {
  expect(userFailure(new RequestError("API copy", code))).toEqual({
    fields: { [field]: copy },
    summary: "",
    duplicate: field,
  });
});

it("keeps server field validation inline and non-field failures visible (AC-01.15)", () => {
  expect(
    userFailure(
      new RequestError("Validation failed", ERROR_CODES.VALIDATION_ERROR, [
        { field: "username", message: "Username is Required" },
      ]),
    ),
  ).toEqual({ fields: { username: "Username is Required" }, summary: "" });
  expect(userFailure(new Error("Service unavailable"))).toEqual({
    fields: {},
    summary: "Service unavailable",
  });
});
