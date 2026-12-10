import type { Page } from "@playwright/test";
export const id = "11111111-1111-4111-8111-111111111111";
export const ticket = {
  id,
  code: "TKT-20261210-0001",
  title: "Issue Deployment Sistem X",
  description: "Muncul error saat mengakses sistem",
  status: "In Progress",
  priority: "Medium",
  category: { id: "category", name: "Project Issue" },
  project: { id: "project", name: "New JFAST" },
  destinationDivision: { id: "infra", name: "Infrastructure" },
  createdBy: { id: "owner", name: "Budi Budiman", username: "budi" },
  assignee: { id: "agent", name: "Rina Hartono", username: "rina" },
  createdAt: "2026-12-10T01:30:00Z",
  updatedAt: "2026-12-10T01:30:00Z",
  commentCount: 0,
  attachmentCount: 0,
};
export function actor(role = "Head of Division", division = "infra", update = true) {
  return {
    id: role === "User" ? "owner" : role === "Agent" ? "agent" : "lead",
    username: "tester",
    name: "Review Test",
    role: { id: role, name: role },
    division: { id: division, name: division },
    permissions: ["ticket.read", ...(update ? ["ticket.update"] : [])],
  };
}
export async function session(page: Page, person = actor()) {
  await page.route("**/api/v1/auth/me", (route) => route.fulfill({ json: { data: person } }));
  await page.route("**/api/v1/notifications/unread-count", (route) =>
    route.fulfill({ json: { data: { count: 0 } } }),
  );
  await page.route("**/api/v1/dashboard", (route) =>
    route.fulfill({
      json: { data: { total: 0, byStatus: {}, byDivision: [], recentTickets: [] } },
    }),
  );
}
