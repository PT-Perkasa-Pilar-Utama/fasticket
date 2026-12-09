import { ALL_PERMISSIONS, type RoleName } from "@fasticket/shared";
import type { Page } from "@playwright/test";

export async function stubAuthenticatedSession(page: Page, role: RoleName = "Admin") {
  let active = true;
  const actor = {
    id: role === "Admin" ? "USR-001" : "USR-002",
    username: role.toLowerCase().replaceAll(" ", "-"),
    name: `${role} Test`,
    role: { id: role.toLowerCase(), name: role },
    division: { id: "Infrastructure", name: "Infrastructure" },
    permissions:
      role === "Admin" ? ALL_PERMISSIONS : ["ticket.read", "ticket.create", "division.read"],
  };
  await page.route("**/api/v1/auth/me", (route) =>
    route.fulfill({
      status: active ? 200 : 401,
      json: active
        ? { data: actor }
        : { error: { code: "UNAUTHENTICATED", message: "Login diperlukan." } },
    }),
  );
  await page.route("**/api/v1/auth/logout", (route) => {
    active = false;
    return route.fulfill({ status: 204 });
  });
}
