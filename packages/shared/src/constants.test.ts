import { describe, expect, it } from "bun:test";
import {
  ALL_PERMISSIONS,
  canTransition,
  isTicketStatus,
  ROLES,
  TICKET_STATUSES,
  TICKET_TRANSITIONS,
} from "./constants";

describe("shared constants", () => {
  it("has no duplicate permission keys", () => {
    expect(new Set(ALL_PERMISSIONS).size).toBe(ALL_PERMISSIONS.length);
  });

  it("defines the four roles from the source document", () => {
    expect(ROLES).toEqual(["Admin", "User", "Agent", "Head of Division"]);
  });

  it("defines a transition list for every ticket status", () => {
    for (const status of TICKET_STATUSES) {
      expect(Array.isArray(TICKET_TRANSITIONS[status])).toBe(true);
    }
  });

  it("only allows the documented transitions", () => {
    expect(canTransition("Open", "Acknowledged")).toBe(true);
    expect(canTransition("Open", "Done")).toBe(false);
    expect(canTransition("Fixed", "In Progress")).toBe(true);
    expect(canTransition("Done", "Open")).toBe(false);
  });

  it("validates ticket statuses", () => {
    expect(isTicketStatus("In Progress")).toBe(true);
    expect(isTicketStatus("Cancelled")).toBe(false);
  });
});
