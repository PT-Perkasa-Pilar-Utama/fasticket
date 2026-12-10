import { describe, expect, it } from "vitest";
import type { Actor } from "../../lib/session";
import { canAssign, isAssignable, pickAgents } from "./rules";

const INFRA = { id: "div-infra", name: "Infrastructure" };
const ticket = { destinationDivision: INFRA };

function actor(role: string, division = INFRA, permissions = ["ticket.assign_member"]): Actor {
  return {
    id: role,
    username: role,
    name: role,
    role: { id: role, name: role },
    division,
    permissions,
  };
}

describe("AC-13.01 who can assign a member", () => {
  it("allows the Head of Division of the destination division", () => {
    expect(canAssign(actor("Head of Division"), ticket)).toBe(true);
  });

  it("allows Admin", () => {
    expect(canAssign(actor("Admin"), ticket)).toBe(true);
  });

  it("refuses the Head of Division of another division", () => {
    const other = { id: "div-hr", name: "HR" };
    expect(canAssign(actor("Head of Division", other), ticket)).toBe(false);
  });

  it("refuses Agent and User even with the permission key", () => {
    expect(canAssign(actor("Agent"), ticket)).toBe(false);
    expect(canAssign(actor("User"), ticket)).toBe(false);
  });

  it("refuses a Head of Division without ticket.assign_member", () => {
    expect(canAssign(actor("Head of Division", INFRA, ["ticket.read"]), ticket)).toBe(false);
    expect(canAssign(undefined, ticket)).toBe(false);
  });
});

describe("AC-13.01 member list", () => {
  it("keeps only active Agents, sorted by name", () => {
    const rows = [
      { id: "3", name: "Zed", isActive: true, role: { name: "Agent" } },
      { id: "1", name: "Ani", isActive: true, role: { name: "Agent" } },
      { id: "2", name: "Budi", isActive: false, role: { name: "Agent" } },
      { id: "4", name: "Cici", isActive: true, role: { name: "User" } },
      { id: "5", name: "Dodi", isActive: true, role: { name: "Head of Division" } },
    ];
    expect(pickAgents(rows)).toEqual([
      { id: "1", name: "Ani" },
      { id: "3", name: "Zed" },
    ]);
  });
});

describe("AC-13.02 assignable statuses", () => {
  it("allows Acknowledged and In Progress only", () => {
    expect(isAssignable("Acknowledged")).toBe(true);
    expect(isAssignable("In Progress")).toBe(true);
    for (const status of ["Open", "Pending", "Fixed", "Done"] as const) {
      expect(isAssignable(status)).toBe(false);
    }
  });
});
