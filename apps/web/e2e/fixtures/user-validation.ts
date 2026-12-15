import { expect, type Page } from "@playwright/test";

export async function fillDuplicateUser(page: Page) {
  await page.getByRole("button", { name: "Add User", exact: true }).click();
  await page.getByLabel("Username", { exact: true }).fill("xyz123");
  await page.getByLabel("Email", { exact: true }).fill("fresh@example.test");
  await page.getByLabel("Name", { exact: true }).fill("Duplicate Test");
  await page.getByLabel("Password", { exact: true }).fill("Password123!");
  await page.getByLabel("Confirm Password", { exact: true }).fill("Password123!");
  await page.getByRole("dialog").getByLabel("Division", { exact: true }).selectOption("HR");
}

export async function expectInlineDuplicate(page: Page, label: string, copy: string) {
  const input = page.getByRole("dialog").getByLabel(label, { exact: true });
  const field = input.locator("..");
  const error = field.getByRole("alert");
  await expect(error).toHaveText(copy);
  await expect(input).toHaveAttribute("aria-invalid", "true");
  await expect(input).toHaveCSS("border-top-color", "rgb(220, 38, 38)");
  await expect(input).toHaveAttribute("aria-describedby", (await error.getAttribute("id")) ?? "");
  const box = await input.boundingBox();
  const message = await error.boundingBox();
  expect(box).not.toBeNull();
  expect(message).not.toBeNull();
  if (box && message) expect(message.y).toBeGreaterThanOrEqual(box.y + box.height);
  await expect(page.getByRole("dialog").locator(".notice.error")).toHaveCount(0);
}
