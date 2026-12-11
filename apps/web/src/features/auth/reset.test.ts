import { describe, expect, it } from "vitest";
import { COPY } from "./copy";
import { emailError, resetErrors } from "./reset-schema";

describe("AC-24.04 reset link request", () => {
  it("requires a well-formed email", () => {
    expect(emailError("  ")).toBe(COPY.required("email"));
    expect(emailError("budi@")).toBe(COPY.invalid.email);
    expect(emailError(" budi@example.com ")).toBeUndefined();
  });
});

describe("AC-24.10 and AC-24.11 new password", () => {
  it("requires both fields", () => {
    expect(resetErrors("", "")).toEqual({
      password: "New Password is Required",
      confirmPassword: "Confirm New Password is Required",
    });
  });

  it("checks length and confirmation", () => {
    expect(resetErrors("short", "short").password).toBe(COPY.invalid.password);
    expect(resetErrors("Password123!", "Password123?")).toEqual({
      confirmPassword: COPY.invalid.confirmPassword,
    });
    expect(resetErrors("Password123!", "Password123!")).toEqual({});
  });
});
