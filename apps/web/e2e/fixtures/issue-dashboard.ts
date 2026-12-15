import type { Page } from "@playwright/test";
import { stubAuthenticatedSession } from "./session";

export async function stubIssueDashboard(page: Page) {
  await stubAuthenticatedSession(page);
  await page.route("**/api/v1/notifications/unread-count", (route) =>
    route.fulfill({ json: { data: { count: 0 } } }),
  );
  await page.route("**/api/v1/dashboard", (route) =>
    route.fulfill({
      json: {
        data: {
          total: 17,
          byStatus: { Open: 2, Acknowledged: 1, "In Progress": 3, Pending: 4, Fixed: 2, Done: 5 },
          byDivision: [],
          recentTickets: [],
        },
      },
    }),
  );
}
