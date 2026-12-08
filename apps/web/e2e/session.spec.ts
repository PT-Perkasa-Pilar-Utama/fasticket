import { expect, test } from "@playwright/test";
import { stubAuthenticatedSession } from "./fixtures/session";

test("unauthenticated routes redirect to login (AC-07.04)", async ({ page }) => {
  await page.route("**/api/v1/auth/me", (route) =>
    route.fulfill({
      status: 401,
      contentType: "application/json",
      body: JSON.stringify({ error: { code: "UNAUTHENTICATED", message: "Login diperlukan." } }),
    }),
  );
  await page.goto("http://127.0.0.1:5174/");
  await expect(page).toHaveURL(/\/login$/);
});
test("mobile shell navigation and logout (AC-17.01)", async ({ page }) => {
  await stubAuthenticatedSession(page);
  await page.setViewportSize({ width: 390, height: 844 });
  await page.goto("/");
  await page.getByRole("button", { name: "Toggle navigation" }).click();
  await page.getByRole("link", { name: "Dashboard", exact: true }).click();
  expect(await page.evaluate(() => document.documentElement.scrollWidth)).toBeLessThanOrEqual(390);
  await page.getByRole("button", { name: "Account menu" }).click();
  await page.getByRole("button", { name: "Logout", exact: true }).click();
  await expect(page).toHaveURL(/\/login$/);
});
