import { ALL_PERMISSIONS, PERMISSION_MODULES } from "@fasticket/shared";
import type { Page, Route } from "@playwright/test";
import type { Input, Role } from "../../src/features/roles/api";

type State = { roles: Role[] };
function write(route: Route, state: State, id: string) {
  const body: Partial<Input> = route.request().postDataJSON();
  const existing = state.roles.find((role) => role.id === id);
  const role: Role = {
    ...(existing ?? {
      id,
      name: "",
      description: "",
      permissionKeys: [],
      isSystem: false,
      userCount: 0,
      createdAt: "2026-12-08",
    }),
    ...body,
    id,
  };
  state.roles = [...state.roles.filter((item) => item.id !== id), role];
  return route.fulfill({
    status: route.request().method() === "POST" ? 201 : 200,
    json: { data: role },
  });
}
function handle(route: Route, state: State) {
  const method = route.request().method();
  const segments = new URL(route.request().url()).pathname.split("/");
  const target = segments.at(-1) === "permissions" ? segments.at(-2) : segments.at(-1);
  const id = target ?? "";
  if (method === "GET") return route.fulfill({ json: { data: state.roles } });
  if (method === "DELETE") {
    state.roles = state.roles.filter((role) => role.id !== id);
    return route.fulfill({ status: 204 });
  }
  return write(route, state, method === "POST" ? crypto.randomUUID() : id);
}
export async function stubRoles(page: Page) {
  const roles: Role[] = [
    {
      id: "user",
      name: "User",
      description: "Accesses assigned features and resources.",
      permissionKeys: ["ticket.create", "ticket.read"],
      isSystem: true,
      userCount: 1,
      createdAt: "2026-12-07",
    },
    {
      id: "admin",
      name: "Admin",
      description: "Manages users, roles, and permissions.",
      permissionKeys: ALL_PERMISSIONS,
      isSystem: true,
      userCount: 1,
      createdAt: "2026-12-07",
    },
    {
      id: "agent",
      name: "Agent",
      description: "Handles assigned tickets and requests.",
      permissionKeys: ["ticket.read", "ticket.update"],
      isSystem: true,
      userCount: 0,
      createdAt: "2026-12-07",
    },
    {
      id: "head",
      name: "Head of Division",
      description: "Oversees operations within a division.",
      permissionKeys: ["ticket.read", "ticket.assign_member"],
      isSystem: true,
      userCount: 0,
      createdAt: "2026-12-07",
    },
  ];
  const state = { roles };
  await page.route("**/api/v1/permissions", (route) =>
    route.fulfill({
      json: {
        data: Object.entries(PERMISSION_MODULES).map(([module, actions]) => ({ module, actions })),
      },
    }),
  );
  await page.route("**/api/v1/roles**", (route) => handle(route, state));
}
