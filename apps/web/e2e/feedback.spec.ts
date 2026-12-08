import { expect, test } from "@playwright/test";

test("shared delete confirmation and success toast (AC-01.09-10, AC-02.10-11, AC-04.08-09)", async ({
  page,
}) => {
  await page.goto("/");
  await page.evaluate(async () => {
    const fixturePath = "/e2e/fixtures/feedback.tsx";
    const { mountFeedback } = await import(fixturePath);
    const root = document.createElement("div");
    root.style.cssText = "position: fixed; right: 24px; bottom: 24px";
    document.body.append(root);
    mountFeedback(root);
  });
  const trigger = page.getByRole("button", { name: "Review deletion", exact: true });
  await trigger.click();
  const dialog = page.getByRole("dialog");
  await expect(dialog.getByRole("heading")).toHaveText(
    "Are you sure want to delete this user (Review User)?",
  );
  expect((await dialog.boundingBox())?.height).toBeLessThanOrEqual(210);
  await dialog.getByRole("button", { name: "Cancel", exact: true }).click();
  await expect(trigger).toBeFocused();
  await trigger.click();
  await dialog.getByRole("button", { name: "Delete", exact: true }).click();
  await expect(dialog).toHaveCount(0);
  await expect(page.getByRole("status")).toHaveText("User was Deleted");
  expect(await page.getByRole("status").evaluate((toast) => getComputedStyle(toast).position)).toBe(
    "fixed",
  );
  await page.setViewportSize({ width: 390, height: 844 });
  await trigger.click();
  expect((await dialog.boundingBox())?.width).toBeLessThanOrEqual(366);
  await page.keyboard.press("Escape");
  await expect(dialog).toHaveCount(0);
});
