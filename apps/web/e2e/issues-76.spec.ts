import { expect, type Locator, test } from "@playwright/test";
import { stubPagination } from "./fixtures/issue-pagination";

async function expectActivePage(nav: Locator, current: number) {
  await expect(nav.getByRole("button", { name: "Page " + current, exact: true })).toHaveAttribute(
    "aria-current",
    "page",
  );
}
async function expectPaginationFits(nav: Locator, width: number) {
  expect(
    await nav.evaluate((element) => {
      const bounds = element.getBoundingClientRect();
      return (
        bounds.left >= 0 && bounds.right <= innerWidth && element.scrollWidth <= element.clientWidth
      );
    }),
  ).toBe(true);
  expect(await nav.page().evaluate(() => document.documentElement.scrollWidth)).toBeLessThanOrEqual(
    width,
  );
}

for (const resource of ["tickets", "users", "roles", "audit"] as const) {
  for (const width of [1440, 390]) {
    test(
      "issue #76 " + resource + " bounds 84-page navigation at " + width + "px",
      async ({ page }) => {
        const size = resource === "tickets" || resource === "roles" ? 6 : 7;
        await page.setViewportSize({ width, height: 900 });
        await stubPagination(page, resource, size);
        await page.goto("/" + resource);
        const nav = page.getByRole("navigation", { name: "Pagination", exact: true });
        await expectActivePage(nav, 1);
        await expect(nav.getByRole("button", { name: "Previous", exact: true })).toBeDisabled();
        await expect(nav.getByRole("button", { name: /^Page / })).toHaveCount(7);
        await expect(nav.getByText("\u2026", { exact: true })).toHaveCount(1);
        await nav.getByRole("button", { name: "Page 84", exact: true }).click();
        await expectActivePage(nav, 84);
        await expect(page.locator(".pagination")).toContainText(
          "Showing " + (83 * size + 1) + "-" + 84 * size + " of " + 84 * size + " records",
        );
        await expect(nav.getByRole("button", { name: "next", exact: true })).toBeDisabled();
        await nav.getByRole("button", { name: "Previous", exact: true }).click();
        await expectActivePage(nav, 83);
        await nav.getByRole("button", { name: "Page 81", exact: true }).click();
        await expectActivePage(nav, 81);
        await expect(nav.getByRole("button", { name: /^Page / })).toHaveCount(7);
        await expectPaginationFits(nav, width);
        await page.screenshot({
          path: "../../docs/evidence/issues-76-77/" + resource + "-" + width + ".png",
          fullPage: true,
        });
        await nav.getByRole("button", { name: "Page 1", exact: true }).click();
        await expectActivePage(nav, 1);
        await nav.getByRole("button", { name: "next", exact: true }).click();
        await expectActivePage(nav, 2);
      },
    );
  }
}
