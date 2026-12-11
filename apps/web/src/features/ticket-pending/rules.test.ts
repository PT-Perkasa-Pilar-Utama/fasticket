import { describe, expect, it } from "vitest";
import { EMPTY_FORM, parsePending } from "./rules";

describe("AC-21.02 pending form", () => {
  it("requires a positive whole estimate and a reason", () => {
    for (const estimate of ["", "0", "-1", "1.5"]) {
      expect(parsePending({ ...EMPTY_FORM, estimate, reason: "abc" }).errors.estimate).toBeTruthy();
    }
    for (const reason of ["", "  ab  ", "a".repeat(1001)]) {
      expect(parsePending({ ...EMPTY_FORM, estimate: "1", reason }).errors.reason).toBeTruthy();
    }
  });

  it("builds the request body", () => {
    expect(
      parsePending({ estimate: "2", range: "Days", reason: "  Menunggu akses " }).input,
    ).toEqual({ estimate: 2, range: "Days", reason: "Menunggu akses" });
  });
});
