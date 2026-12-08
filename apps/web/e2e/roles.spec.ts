import { expect, test } from "@playwright/test";

test("role matrix, create, view, edit, cancel, delete (AC-02.01-12)", async ({ page }) => {
  await page.goto("/roles");
  await expect(page.getByRole("heading", { name: "All Roles" })).toBeVisible();
  await page.getByRole("button", { name: "Create Role", exact: true }).click();
  await page.getByLabel("Role Name").fill("Head of Sales");
  await page.getByLabel("Description", { exact: true }).fill("Head of sales");
  await page
    .locator(".permission-group")
    .filter({ has: page.getByText("Ticket", { exact: true }) })
    .getByLabel("Create", { exact: true })
    .check();
  await page.getByRole("button", { name: "Create", exact: true }).click();
  await expect(page.getByRole("status")).toHaveText("New Role Added");
  const card = page
    .locator("article")
    .filter({ has: page.getByRole("heading", { name: "Head of Sales", exact: true }) });
  await card.getByRole("button", { name: "View Permissions" }).click();
  await expect(page.getByRole("heading", { name: "Permission Details" })).toBeVisible();
  await expect(page.getByRole("checkbox").first()).toBeChecked();
  await page.getByRole("button", { name: "Close", exact: true }).last().click();
  await card.getByRole("button", { name: "Update", exact: true }).click();
  await page.getByRole("button", { name: "Cancel", exact: true }).click();
  await card.getByRole("button", { name: "Update", exact: true }).click();
  await page.getByLabel("Assign_member", { exact: true }).check();
  await page.getByRole("button", { name: "Update", exact: true }).last().click();
  await expect(page.getByRole("status")).toHaveText("Role was Updated");
  await card.getByRole("button", { name: "Delete", exact: true }).click();
  await page.getByRole("button", { name: "No", exact: true }).click();
  await expect(card).toBeVisible();
  await card.getByRole("button", { name: "Delete", exact: true }).click();
  await page.getByRole("button", { name: "Yes", exact: true }).click();
  await expect(card).toHaveCount(0);
});

test("mobile permission dialog closes with Escape", async ({ page }) => {
  await page.setViewportSize({ width: 390, height: 844 });
  await page.goto("/roles");
  await page.getByRole("button", { name: "Create Role", exact: true }).click();
  await expect(page.getByRole("dialog")).toBeVisible();
  expect(await page.evaluate(() => document.documentElement.scrollWidth)).toBeLessThanOrEqual(390);
  await page.keyboard.press("Escape");
  await expect(page.getByRole("dialog")).toHaveCount(0);
});
