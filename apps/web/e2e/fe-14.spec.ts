import { expect, test } from "@playwright/test";

const id = "11111111-1111-4111-8111-111111111111";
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

test("notification badge, panel read-all and ticket navigation (AC-14.01-02)", async ({ page }) => {
  let count = 2;
  let reads = 0;
  await page.route("**/api/v1/auth/me", (route) => route.fulfill({ json: { data: actor } }));
  await page.route("**/api/v1/notifications/unread-count", (route) =>
    route.fulfill({ json: { data: { count } } }),
  );
  await page.route("**/api/v1/notifications?*", (route) =>
    route.fulfill({
      json: {
        data: [
          {
            id: "notice",
            type: "ticket_pending",
            title: "Tiket dalam pending",
            body: ticket.title,
            ticketId: id,
            ticketCode: ticket.code,
            readAt: null,
            createdAt: ticket.createdAt,
          },
          {
            id: "assigned",
            type: "ticket_assigned",
            title: "Status Ticket menjadi In Progress",
            body: null,
            ticketId: null,
            ticketCode: null,
            readAt: null,
            createdAt: ticket.createdAt,
          },
        ],
        meta: { page: 1, pageSize: 20, total: 1, totalPages: 1 },
      },
    }),
  );
  await page.route("**/api/v1/notifications/read-all", (route) => {
    count = 0;
    return route.fulfill({ json: { data: { updated: 2 } } });
  });
  await page.route("**/api/v1/notifications/notice/read", (route) => {
    reads++;
    return route.fulfill({ json: { data: {} } });
  });
  await page.goto("/");
  await expect(page.locator(".notification-count")).toHaveText("2");
  await page.getByRole("button", { name: "Notification", exact: true }).click();
  await expect(page.getByText("Tiket dalam pending", { exact: true })).toBeVisible();
  await expect(page.locator(".notification-count")).toHaveCount(0);
  const warning = page.locator(".notification-symbol").first();
  await expect(warning.locator("circle")).toHaveCount(1);
  await expect(page.locator(".notification-symbol.success")).toHaveCount(1);
  expect(await warning.evaluate((el) => getComputedStyle(el).backgroundColor)).toBe(
    "rgb(56, 79, 216)",
  );
  await page
    .locator(".notification-panel")
    .screenshot({ path: "../../docs/evidence/FE-S1-14-icons-review.png" });
  await page.getByRole("link", { name: "Tiket dalam pending", exact: true }).click();
  await expect(page).toHaveURL(new RegExp("/tickets/" + id + "$"));
  expect(reads).toBe(1);
});
test("badge polls after thirty seconds and panel closes with Escape (AC-14.01)", async ({
  page,
}) => {
  let count = 1;
  await page.clock.install();
  await page.route("**/api/v1/auth/me", (route) => route.fulfill({ json: { data: actor } }));
  await page.route("**/api/v1/notifications/unread-count", (route) =>
    route.fulfill({ json: { data: { count } } }),
  );
  await page.route("**/api/v1/notifications?*", (route) => route.fulfill({ json: { data: [] } }));
  await page.route("**/api/v1/notifications/read-all", (route) =>
    route.fulfill({ json: { data: { updated: 0 } } }),
  );
  await page.goto("/");
  await expect(page.locator(".notification-count")).toHaveText("1");
  count = 3;
  await page.clock.fastForward(30001);
  await expect(page.locator(".notification-count")).toHaveText("3");
  await page.getByRole("button", { name: "Notification", exact: true }).click();
  await expect(page.getByText("Belum ada notifikasi.")).toBeVisible();
  await page.keyboard.press("Escape");
  await expect(page.getByText("Belum ada notifikasi.")).toHaveCount(0);
});
