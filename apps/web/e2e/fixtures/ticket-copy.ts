import { expect, type Page } from "@playwright/test";

export async function createTicketForCopy(page: Page) {
  await page.goto("/tickets");
  await page.getByRole("button", { name: "New Ticket", exact: true }).click();
  await page
    .getByRole("dialog")
    .getByLabel("Ticket name", { exact: true })
    .fill("Clipboard ticket");
  await page.getByLabel("Description", { exact: true }).fill("Copy feedback verification");
  await page
    .getByRole("dialog")
    .getByLabel("Category", { exact: true })
    .selectOption({ label: "New Email Creation" });
  await page
    .getByLabel("Destination Division", { exact: true })
    .selectOption({ label: "Infrastructure" });
  await page.getByRole("button", { name: "Create", exact: true }).click();
  await expect(page.getByRole("heading", { name: "Ticket created" })).toBeVisible();
}

export async function closeCreatedTicket(page: Page) {
  const dialog = page.getByRole("dialog");
  await expect(dialog.getByRole("heading", { name: "Ticket created", exact: true })).toBeVisible();
  await expect(dialog.getByRole("button", { name: "Cancel", exact: true })).toHaveCount(0);
  await expect(dialog.getByRole("button", { name: "Close", exact: true })).toBeVisible();
  await page.screenshot({ path: "../../docs/evidence/issue-83/success-close.png", fullPage: true });
  await dialog.getByRole("button", { name: "Close", exact: true }).click();
  await expect(dialog).toHaveCount(0);
}

export async function verifyCopyToast(page: Page, code: string | null) {
  const dialogBeforeCopy = await page.getByRole("dialog").boundingBox();
  await page.getByRole("button", { name: "Copy", exact: true }).click();
  const toast = page.getByRole("status");
  await expect(toast).toHaveText("Ticket Code Copied to Clipboard");
  await expect(toast).toHaveClass("success-toast");
  await expect(toast.locator(".feedback-icon")).toBeVisible();
  await expect(toast).toHaveCSS("position", "fixed");
  await expect(toast).toHaveCSS("border-radius", "8px");
  expect((await toast.boundingBox())?.y).toBe(30);
  expect(await page.getByRole("dialog").boundingBox()).toEqual(dialogBeforeCopy);
  expect(await page.evaluate(() => navigator.clipboard.readText())).toBe(code);
  await page.screenshot({ path: "../../docs/evidence/FE-S1-08-copy-toast.png" });
  await toast.getByRole("button", { name: "Close notification" }).click();
  await expect(toast).toHaveCount(0);
  await expect(page.getByRole("heading", { name: "Ticket created" })).toBeVisible();
  await page.getByRole("button", { name: "Copy", exact: true }).click();
  await expect(toast).toBeVisible();
  await expect(toast).toHaveCount(0, { timeout: 4000 });
  await page.setViewportSize({ width: 390, height: 844 });
  await page.getByRole("button", { name: "Copy", exact: true }).click();
  await expect(toast).toBeVisible();
  expect((await toast.boundingBox())?.width).toBe(358);
  expect(await page.evaluate(() => document.documentElement.scrollWidth)).toBeLessThanOrEqual(390);
  await toast.getByRole("button", { name: "Close notification" }).click();
  await page.setViewportSize({ width: 1440, height: 939 });
}
