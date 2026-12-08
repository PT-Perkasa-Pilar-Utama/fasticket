import { expect, test } from "@playwright/test";

test("project create/edit/delete/cancel/date and ticket guards (AC-04.01-12)", async ({ page }) => {
  await page.goto("/projects");
  await expect(page.getByRole("heading", { name: "All Project" })).toBeVisible();
  await page.getByRole("button", { name: "Add Project", exact: true }).click();
  await page.getByLabel("Project Name").fill("Review Project");
  await page.getByLabel("Start Date").fill("2026-02-04");
  await page.getByLabel("End Date").fill("2026-01-04");
  await page.getByRole("button", { name: "Create", exact: true }).click();
  await expect(page.getByRole("alert")).toHaveText("Select End Date After Start Date");
  await expect(page.getByLabel("End Date")).toHaveValue("");
  await page.getByRole("button", { name: "Create", exact: true }).click();
  await expect(page.getByRole("status")).toHaveText("New Project Added");
  const row = page.getByRole("row").filter({ hasText: "Review Project" });
  await row.getByRole("button", { name: "Update", exact: true }).click();
  await page.getByRole("button", { name: "Cancel", exact: true }).click();
  await row.getByRole("button", { name: "Update", exact: true }).click();
  await page.getByLabel("Project Name").fill("Updated Project");
  await page.getByRole("button", { name: "Update", exact: true }).last().click();
  await expect(page.getByRole("status")).toHaveText("Project was Updated");
  const updated = page.getByRole("row").filter({ hasText: "Updated Project" });
  await updated.getByRole("button", { name: "Delete", exact: true }).click();
  await page.getByRole("button", { name: "No", exact: true }).click();
  await updated.getByRole("button", { name: "Delete", exact: true }).click();
  await page.getByRole("button", { name: "Yes", exact: true }).click();
  await expect(updated).toHaveCount(0);
  await page
    .getByRole("row")
    .filter({ hasText: "Catalog App" })
    .getByRole("button", { name: "Delete", exact: true })
    .click();
  await page.getByRole("button", { name: "Yes", exact: true }).click();
  await expect(page.getByRole("alert")).toHaveText("This Project still has Active Ticket");
});
