import { ALL_PERMISSIONS } from "@fasticket/shared";
import { expect, type Page, test } from "@playwright/test";
import { stubIssueDashboard } from "./fixtures/issue-dashboard";

for (const name of ["Budi Santoso", "  "]) {
  test(`issue #77 B1 topbar uses the signed-in name ${JSON.stringify(name)}`, async ({ page }) => {
    await stubIssueDashboard(page);
    await page.route("**/api/v1/auth/me", (route) =>
      route.fulfill({
        json: {
          data: {
            id: "user",
            username: "budi",
            name,
            role: { id: "admin", name: "Admin" },
            division: { id: "it", name: "IT" },
            permissions: ALL_PERMISSIONS,
          },
        },
      }),
    );
    await page.goto("/");
    await expect(page.getByLabel("Total Tickets", { exact: true })).toHaveText("17");
    await expect(page.getByRole("button", { name: "Account menu" }).locator(".avatar")).toHaveText(
      name.trim() ? "BS" : "?",
    );
  });
}

test("issue #77 B2 empty divisions hide the axis; populated divisions keep their scale (AC-15.01)", async ({
  page,
}) => {
  await stubIssueDashboard(page);
  await page.goto("/");
  const chart = page.locator(".dashboard-division-panel");
  await expect(chart.getByText("Tidak ada tiket untuk ditampilkan", { exact: true })).toBeVisible();
  await expect(chart.getByRole("meter")).toHaveCount(0);
  await expect(chart.locator(".dashboard-chart-axis")).toHaveCount(0);
  await page.screenshot({
    path: "../../docs/evidence/issues-76-77/divisions-empty.png",
    fullPage: true,
  });
  await stubPopulatedDivisions(page);
  await page.reload();
  await expect(chart.getByRole("meter", { name: "Infrastructure" })).toHaveAttribute("value", "17");
  await expect(chart.locator(".dashboard-chart-axis span")).toHaveText([
    "0",
    "3",
    "6",
    "9",
    "12",
    "15",
    "18",
  ]);
  await expect(chart.getByText("Tidak ada tiket untuk ditampilkan", { exact: true })).toHaveCount(
    0,
  );
  await page.screenshot({
    path: "../../docs/evidence/issues-76-77/divisions-populated.png",
    fullPage: true,
  });
});

async function stubPopulatedDivisions(page: Page) {
  await page.route("**/api/v1/dashboard", (route) =>
    route.fulfill({
      json: {
        data: {
          total: 17,
          byStatus: { Open: 17 },
          recentTickets: [],
          byDivision: [{ division: { id: "it", name: "Infrastructure" }, count: 17 }],
        },
      },
    }),
  );
}
