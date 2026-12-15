import { ALL_PERMISSIONS } from "@fasticket/shared";
import { expect, it } from "vitest";
import { routeAllowed, visibleNavigation } from "./navigation";

const paths = ["/tickets", "/users", "/roles", "/divisions", "/audit", "/projects", "/categories"];

it("shows only the Tickets group for ticket-only permissions (issue #79)", () => {
  const groups = visibleNavigation(["ticket.read", "ticket.create", "ticket.update"], paths);
  expect(groups.map((group) => group.title)).toEqual(["Tickets"]);
  expect(groups[0]?.links.map((link) => link.path)).toEqual(["/", "/tickets"]);
  expect(routeAllowed("/users", ["ticket.read"])).toBe(false);
});

it("shows only Projects when only its management permissions are present (issue #79)", () => {
  const groups = visibleNavigation(["project.read", "category.read"], paths);
  expect(groups.map((group) => group.title)).toEqual(["Projects"]);
  expect(groups[0]?.links.map((link) => link.path)).toEqual(["/projects", "/categories"]);
});

it("keeps all Admin groups and removes unavailable routes and empty/loading groups (issue #79)", () => {
  expect(visibleNavigation(ALL_PERMISSIONS, paths).map((group) => group.title)).toEqual([
    "Tickets",
    "Admin Tools",
    "Projects",
  ]);
  expect(visibleNavigation(["user.read", "project.read"], ["/projects"])).toEqual([
    {
      title: "Projects",
      links: [
        { title: "Projects", path: "/projects", icon: "project", permission: "project.read" },
      ],
    },
  ]);
  expect(visibleNavigation([], paths)).toEqual([]);
  expect(visibleNavigation(["user.read"], [])).toEqual([]);
});
