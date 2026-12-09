import { describe, expect, it } from "vitest";
import { RequestError } from "../../lib/response-errors";
import { COPY } from "./copy";
import { loginFailureMessage, registerFailure } from "./errors";
import { type RegisterValues, toRegisterInput, validateLogin, validateRegister } from "./schema";

const DIVISION_ID = "3f2b8c1e-5a4d-4e6f-9b7a-1c2d3e4f5a6b";

const valid: RegisterValues = {
  name: "Budi Budiman",
  username: "budi",
  email: "budi@example.com",
  password: "Password123!",
  confirmPassword: "Password123!",
  divisionId: DIVISION_ID,
};

describe("login validation (AC-07.03)", () => {
  it("accepts a username and a password", () => {
    expect(validateLogin({ username: "admin", password: "x" })).toEqual({});
  });

  it("requires both fields", () => {
    expect(validateLogin({ username: "  ", password: "" })).toEqual({
      username: COPY.required("username"),
      password: COPY.required("password"),
    });
  });
});

describe("register validation (AC-06.04)", () => {
  it("accepts a complete form", () => {
    expect(validateRegister(valid)).toEqual({});
  });

  it("requires every field", () => {
    const errors = validateRegister({
      name: "",
      username: "",
      email: "",
      password: "",
      confirmPassword: "",
      divisionId: "",
    });
    expect(Object.keys(errors).sort()).toEqual(
      ["confirmPassword", "divisionId", "email", "name", "password", "username"].sort(),
    );
    expect(errors.divisionId).toBe(COPY.required("divisionId"));
  });

  it("rejects short, malformed, and mismatched values", () => {
    const errors = validateRegister({
      ...valid,
      name: "B",
      username: "bu",
      email: "not-an-email",
      password: "short",
      confirmPassword: "other",
    });
    expect(errors.name).toBe(COPY.invalid.name);
    expect(errors.username).toBe(COPY.invalid.username);
    expect(errors.email).toBe(COPY.invalid.email);
    expect(errors.password).toBe(COPY.invalid.password);
    expect(errors.confirmPassword).toBe(COPY.invalid.confirmPassword);
  });

  it("flags only the confirmation when passwords differ", () => {
    expect(validateRegister({ ...valid, confirmPassword: "Password123?" })).toEqual({
      confirmPassword: COPY.invalid.confirmPassword,
    });
  });

  it("trims text fields and never sends the confirmation", () => {
    const input = toRegisterInput({ ...valid, name: "  Budi  ", email: " budi@example.com " });
    expect(input).toEqual({
      name: "Budi",
      username: "budi",
      email: "budi@example.com",
      password: "Password123!",
      divisionId: DIVISION_ID,
    });
  });
});

describe("auth error mapping", () => {
  it("shows the generic credentials message for INVALID_CREDENTIALS (AC-07.03)", () => {
    const error = new RequestError("server text", "INVALID_CREDENTIALS");
    expect(loginFailureMessage(error)).toBe(COPY.invalidCredentials);
  });

  it("keeps the server message for other login failures", () => {
    expect(loginFailureMessage(new RequestError("Terlalu banyak percobaan.", "RATE_LIMITED"))).toBe(
      "Terlalu banyak percobaan.",
    );
    expect(loginFailureMessage(new Error("boom"))).toBe(COPY.generic);
  });

  it("maps duplicate username and email to their fields (AC-06.05, AC-06.06)", () => {
    const username = registerFailure(
      new RequestError("Username sudah terdaftar", "DUPLICATE_USERNAME"),
    );
    expect(username).toEqual({ fields: { username: "Username sudah terdaftar" }, banner: "" });
    const email = registerFailure(new RequestError("Email sudah terdaftar", "DUPLICATE_EMAIL"));
    expect(email.fields.email).toBe("Email sudah terdaftar");
  });

  it("maps server field errors and drops unknown fields", () => {
    const error = new RequestError("Periksa kembali.", "VALIDATION_ERROR", [
      { field: "name", message: "Name is Required" },
      { field: "role", message: "ignored" },
    ]);
    expect(registerFailure(error)).toEqual({ fields: { name: "Name is Required" }, banner: "" });
  });

  it("falls back to a banner without field details", () => {
    expect(registerFailure(new RequestError("Layanan belum tersedia.", "UNAVAILABLE")).banner).toBe(
      "Layanan belum tersedia.",
    );
    expect(registerFailure("boom")).toEqual({ fields: {}, banner: COPY.generic });
  });
});
