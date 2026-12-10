import { describe, expect, it } from "vitest";
import type { Actor } from "../../lib/session";
import { canComment } from "./access";

const user: Actor = {
  id: "owner",
  username: "owner",
  name: "Owner",
  role: { id: "user", name: "User" },
  division: { id: "hr", name: "HR" },
  permissions: ["ticket.read", "ticket.create"],
};
describe("comment eligibility follows API policy (AC-20.01, AC-20.02)", () => {
  it("keeps a read/create-only creator gated until BE accepts creator replies", () => {
    expect(canComment(user)).toBe(false);
  });
  it("does not turn unrelated read access into write access", () => {
    expect(canComment({ ...user, id: "other" })).toBe(false);
  });
  it("does not infer permission from the User role or ticket creation", () => {
    expect(canComment({ ...user, permissions: ["ticket.create"] })).toBe(false);
  });
  it("permits explicit update access and denies an absent session", () => {
    expect(canComment({ ...user, permissions: [...user.permissions, "ticket.update"] })).toBe(true);
    expect(canComment(undefined)).toBe(false);
  });
});
