import { expect, test } from "@playwright/test";

const ticket = {
  id: "11111111-1111-4111-8111-111111111111",
  code: "TKT-20261209-0001",
  title: "Issue Deployment Sistem X",
  description: "Muncul error saat mengakses sistem",
  status: "Open",
  priority: "Medium",
  category: { id: "cat", name: "Project Issue" },
  project: { id: "project", name: "New JFAST" },
  destinationDivision: { id: "Infrastructure", name: "Infrastructure" },
  createdBy: { id: "owner", name: "Budi Budiman", username: "budi" },
  assignee: { id: "agent", name: "Tatang", username: "tatang" },
  createdAt: "2026-12-09T08:00:00Z",
  updatedAt: "2026-12-09T08:00:00Z",
  attachmentCount: 0,
  commentCount: 0,
};
const actor = {
  id: "head",
  username: "head",
  name: "Head Test",
  role: { id: "head", name: "Head of Division" },
  division: { id: "Infrastructure", name: "Infrastructure" },
  permissions: ["ticket.read", "ticket.update", "ticket.set_priority"],
};

const summary = {
  total: 17,
  byStatus: { Open: 2, Acknowledged: 1, "In Progress": 3, Pending: 4, Fixed: 2, Done: 5 },
  byDivision: [{ division: { id: "Infrastructure", name: "Infrastructure" }, count: 17 }],
  recentTickets: Array.from({ length: 10 }, (_, i) => ({
    ...ticket,
    id: "ticket-" + i,
    title: "Ticket " + i,
  })),
};
test("dashboard uses scoped API aggregates, shows ten recent tickets and opens detail modal (AC-15.01-04)", async ({
  page,
}) => {
  await page.route("**/api/v1/auth/me", (route) => route.fulfill({ json: { data: actor } }));
  await page.route("**/api/v1/dashboard", (route) => route.fulfill({ json: { data: summary } }));
  await page.route("**/api/v1/tickets/ticket-0", (route) =>
    route.fulfill({ json: { data: ticket } }),
  );
  await page.goto("/");
  await expect(page.getByLabel("Total Tickets", { exact: true })).toHaveText("17");
  await expect(page.getByLabel("Fixed tickets", { exact: true })).toHaveText("2");
  await expect(page.locator(".dashboard-recent-ticket")).toHaveCount(10);
  await page.locator(".dashboard-recent-ticket").first().click();
  await expect(
    page.getByRole("dialog").getByText(ticket.description, { exact: true }),
  ).toBeVisible();
  await page.getByRole("dialog").getByRole("button", { name: "Close", exact: true }).last().click();
  await expect(page.getByLabel("Search Tickets", { exact: true })).toHaveCount(0);
  await page.getByRole("button", { name: "Search ticket", exact: true }).click();
  await expect(page.getByRole("heading", { name: "Check Ticket Status" })).toBeVisible();
  await page.getByRole("dialog").getByRole("button", { name: "Cancel", exact: true }).click();
  await expect(page.locator(".dashboard-recent-ticket")).toHaveCount(10);
});
test("dashboard error is recoverable and mobile cards do not overflow (AC-15.01, AC-15.04)", async ({
  page,
}) => {
  await page.route("**/api/v1/auth/me", (route) =>
    route.fulfill({ json: { data: { ...actor, role: { id: "user", name: "User" } } } }),
  );
  await page.route("**/api/v1/dashboard", (route) =>
    route.fulfill({
      status: 503,
      json: { error: { code: "SERVICE_UNAVAILABLE", message: "Layanan belum tersedia." } },
    }),
  );
  await page.goto("/");
  await expect(page.getByRole("alert")).toHaveText("Layanan belum tersedia.");
  await page.route("**/api/v1/dashboard", (route) =>
    route.fulfill({
      json: { data: { total: 0, byStatus: {}, byDivision: [], recentTickets: [] } },
    }),
  );
  await page.setViewportSize({ width: 390, height: 844 });
  await page.getByRole("button", { name: "Coba lagi" }).click();
  await expect(page.getByLabel("Total Tickets", { exact: true })).toHaveText("0");
  expect(await page.evaluate(() => document.documentElement.scrollWidth)).toBeLessThanOrEqual(390);
});
