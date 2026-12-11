import { describe, expect, it } from "vitest";
import { routeAllowed } from "../../lib/navigation";
import type { Actor } from "../../lib/session";
import {
  AUDIT_PAGE_SIZE,
  activityLabel,
  auditQuery,
  canViewAudit,
  EMPTY_FILTERS,
  formatDateActivity,
  formatTimeActivity,
  searchActor,
  usernameLabel,
} from "./rules";

const ADMIN_PERMISSIONS = [
  "ticket.read",
  "user.read",
  "role.read",
  "role.assign_permission",
  "division.read",
];
const HEAD_PERMISSIONS = ["ticket.read", "user.read", "role.read", "division.read"];

function actor(role: string): Actor {
  return {
    id: role,
    username: role,
    name: role,
    role: { id: role, name: role },
    division: { id: "d", name: "D" },
    permissions: [],
  };
}

describe("AC-18.01 access to the audit trail", () => {
  it("is for Admin only", () => {
    expect(canViewAudit(actor("Admin"))).toBe(true);
    for (const role of ["Head of Division", "Agent", "User"]) {
      expect(canViewAudit(actor(role))).toBe(false);
    }
    expect(canViewAudit(undefined)).toBe(false);
  });

  it("opens the menu entry for Admin but not for a Head of Division with the seed permissions", () => {
    expect(routeAllowed("/audit", ADMIN_PERMISSIONS)).toBe(true);
    expect(routeAllowed("/audit", HEAD_PERMISSIONS)).toBe(false);
  });
});

describe("AC-18.01 audit list formatting", () => {
  it("formats Date Activity (DD/MM/YYYY) and Time Activity (GMT +7) in Asia/Jakarta", () => {
    expect(formatDateActivity("2026-11-30T13:30:20.000Z")).toBe("30/11/2026");
    expect(formatTimeActivity("2026-11-30T13:30:20.000Z")).toBe("20:30:20 (GMT +7)");
    expect(formatDateActivity("2026-12-08T17:00:00.000Z")).toBe("09/12/2026");
    expect(formatTimeActivity("2026-12-08T17:00:00.000Z")).toBe("00:00:00 (GMT +7)");
  });

  it("maps action keys to readable Activity Type labels", () => {
    expect(activityLabel("auth.login_succeeded")).toBe("Login");
    expect(activityLabel("ticket.created")).toBe("Create Ticket");
    expect(activityLabel("workflow.updated")).toBe("Update Workflow");
    expect(activityLabel("auth.logged_out")).toBe("Logout");
  });

  it("shows username or a dash when there is no actor", () => {
    expect(usernameLabel(null)).toBe("-");
    expect(usernameLabel({ username: "andi.pratama", name: "Andi Pratama" })).toBe("andi.pratama");
  });

  it("asks the API for seven entries per page with default desc order", () => {
    expect(auditQuery(2, EMPTY_FILTERS)).toEqual({
      page: 2,
      pageSize: AUDIT_PAGE_SIZE,
      from: undefined,
      to: undefined,
      actorId: undefined,
      order: "desc",
    });
  });
});

describe("AC-18.01 action labels", () => {
  it("uses the wording of catalog 15.3", () => {
    expect(activityLabel("auth.password_reset_requested")).toBe("Reset email requested");
    expect(activityLabel("auth.password_reset_completed")).toBe("Password changed through reset");
    expect(activityLabel("ticket.comment_added")).toBe("Comment submitted");
    expect(activityLabel("ticket.attachment_added")).toBe("Attachment uploaded");
    expect(activityLabel("workflow.executed")).toBe("Execution result");
  });
});

describe("AC-18.02 and AC-18.03 filters", () => {
  const actors = [{ id: "actor-1", username: "andi.pratama" }];

  it("accepts only an exact username", () => {
    expect(searchActor("  ", actors)).toEqual({ kind: "all" });
    expect(searchActor(" Andi.Pratama ", actors)).toEqual({ kind: "actor", actorId: "actor-1" });
    expect(searchActor("andi", actors)).toEqual({ kind: "none" });
    expect(searchActor("Create Ticket", actors)).toEqual({ kind: "none" });
    expect(searchActor("andi.pratama", undefined)).toEqual({ kind: "unknown" });
  });

  it("sends a single-day range, actorId, and order", () => {
    const filters = { q: "andi.pratama", date: "2026-11-30", order: "asc" as const };
    expect(auditQuery(1, filters, "actor-1")).toEqual({
      page: 1,
      pageSize: 7,
      from: "2026-11-30",
      to: "2026-11-30",
      actorId: "actor-1",
      order: "asc",
    });
  });
});
