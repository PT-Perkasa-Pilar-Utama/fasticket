import { buildPaginationMeta } from "@fasticket/shared";
import type { Page } from "@playwright/test";
import { stubAuthenticatedSession } from "./session";
import { initialTicketFixtures } from "./ticket-data";

const user = {
  id: "user",
  username: "budi",
  name: "Budi Santoso",
  email: "budi@example.test",
  division: { id: "it", name: "IT" },
  role: { id: "user", name: "User" },
  isActive: true,
};
const samples = {
  tickets: initialTicketFixtures()[0],
  users: user,
  roles: {
    id: "role",
    name: "Role",
    description: "Support role",
    permissionKeys: [],
    isSystem: false,
    userCount: 0,
    createdAt: "2026-12-15T00:00:00Z",
  },
  audit: {
    id: "audit",
    actor: user,
    action: "user.create",
    entityType: "user",
    entityId: "user",
    metadata: null,
    ipAddress: null,
    userAgent: null,
    createdAt: "2026-12-15T00:00:00Z",
  },
};

export async function stubPagination(page: Page, resource: keyof typeof samples, size: number) {
  await stubAuthenticatedSession(page);
  for (const path of ["divisions", "categories", "permissions", "ticket-options/categories"]) {
    await page.route(`**/api/v1/${path}**`, (route) => route.fulfill({ json: { data: [] } }));
  }
  await page.route("**/api/v1/notifications/unread-count", (route) =>
    route.fulfill({ json: { data: { count: 0 } } }),
  );
  if (resource === "audit") {
    await page.route("**/api/v1/users?*", (route) => route.fulfill({ json: { data: [] } }));
  }
  const rows = Array.from({ length: 84 * size }, (_, index) => ({
    ...samples[resource],
    id: `${resource}-${index + 1}`,
  }));
  await page.route(`**/api/v1/${resource}?*`, (route) => {
    const query = new URL(route.request().url()).searchParams;
    const current = Number(query.get("page") ?? 1);
    const pageSize = Number(query.get("pageSize") ?? size);
    return route.fulfill({
      json: {
        data: rows.slice((current - 1) * pageSize, current * pageSize),
        meta: buildPaginationMeta(current, pageSize, rows.length),
      },
    });
  });
}
