import { describe, expect, it } from "vitest";
import { formatTicketCode } from "./format";

describe("formatTicketCode", () => {
  it("formats the documented ticket code", () => {
    expect(formatTicketCode(new Date(Date.UTC(2026, 1, 5)), 1)).toBe("TKT-20260205-0001");
  });

  it("pads the sequence to four digits", () => {
    expect(formatTicketCode(new Date(Date.UTC(2026, 11, 31)), 42)).toBe("TKT-20261231-0042");
  });
});
