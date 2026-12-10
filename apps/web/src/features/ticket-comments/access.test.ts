import { describe, expect, it } from "vitest";
import type { Actor } from "../../lib/session";
import { canComment } from "./access";

const ticket = { createdBy: { id: "owner", name: "Owner", username: "owner" } };
const user: Actor = {
  id: "owner",
  username: "owner",
  name: "Owner",
  role: { id: "user", name: "User" },
  division: { id: "hr", name: "HR" },
  permissions: ["ticket.read", "ticket.create"],
};
describe("comment eligibility (AC-20.01, AC-20.02)", () => {
  it("allows the creator with default User permissions without ticket.update", () => {
    expect(canComment(user, ticket)).toBe(true);
  });
  it("does not turn read access on someone else's ticket into write access", () => {
    expect(canComment({ ...user, id: "other" }, ticket)).toBe(false);
  });
  it("requires read permission for the creator exception", () => {
    expect(canComment({ ...user, permissions: ["ticket.create"] }, ticket)).toBe(false);
  });
  it("keeps existing ticket.update eligibility and denies an absent session", () => {
    expect(canComment({ ...user, id: "agent", permissions: ["ticket.update"] }, ticket)).toBe(true);
    expect(canComment(undefined, ticket)).toBe(false);
  });
});
