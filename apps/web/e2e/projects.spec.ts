import { expect, test } from "@playwright/test";
import { stubProjects } from "./fixtures/projects";
import { stubAuthenticatedSession } from "./fixtures/session";

test.beforeEach(async ({ page }) => {
  await stubAuthenticatedSession(page);
  await stubProjects(page);
});

test("project create/edit/delete/cancel/date and ticket guards (AC-04.01-12)", async ({ page }) => {
  await page.goto("/projects");
  await expect(page.getByRole("heading", { name: "All Project" })).toBeVisible();
  await expect(page.getByRole("columnheader")).toHaveText([
    "ID",
    "Project Name",
    "Start Date",
    "End Date",
    "Actions",
  ]);
  await expect(page.locator("tbody tr").first().getByRole("cell").first()).toHaveText("PRJ-001");
  const tableTop = (await page.getByRole("table").boundingBox())?.y;
  const columns = await page
    .getByRole("columnheader")
    .evaluateAll((headers) => headers.map((header) => header.getBoundingClientRect().width));
  expect(columns[0]).toBeCloseTo(columns[1] ?? 0, 0);
  expect(columns[3]).toBeCloseTo(columns[0] ?? 0, 0);
  expect((await page.locator("tbody tr").first().boundingBox())?.height).toBe(51);
  await page.getByRole("button", { name: "Add Project", exact: true }).click();
  await page.getByLabel("Project Name").fill("Review Project");
  await page.getByLabel("Start Date").fill("2026-02-04");
  await page.getByLabel("End Date").fill("2026-01-04");
  await page.getByRole("button", { name: "Create", exact: true }).click();
  await expect(page.getByRole("alert")).toHaveText("Select End Date After Start Date");
  await expect(page.getByLabel("End Date")).toHaveValue("");
  await page.getByRole("button", { name: "Create", exact: true }).click();
  await expect(page.getByRole("status")).toHaveText("New Project Added");
  expect((await page.getByRole("table").boundingBox())?.y).toBe(tableTop);
  expect(await page.getByRole("status").evaluate((toast) => getComputedStyle(toast).position)).toBe(
    "fixed",
  );
  expect((await page.getByRole("status").boundingBox())?.y).toBe(30);
  const row = page.getByRole("row").filter({ hasText: "Review Project" });
  await expect(row.getByRole("cell").first()).toHaveText(/^[0-9a-f-]{36}$/);
  await row.getByRole("button", { name: "Update", exact: true }).click();
  await page.getByRole("button", { name: "Cancel", exact: true }).click();
  await row.getByRole("button", { name: "Update", exact: true }).click();
  await page.getByLabel("Project Name").fill("Updated Project");
  await page.getByRole("button", { name: "Update", exact: true }).last().click();
  await expect(page.getByRole("status")).toHaveText("Project was Updated");
  await page.getByRole("button", { name: "Close notification", exact: true }).click();
  await expect(page.getByRole("status")).toHaveCount(0);
  const updated = page.getByRole("row").filter({ hasText: "Updated Project" });
  await updated.getByRole("button", { name: "Delete", exact: true }).click();
  await expect(page.getByRole("dialog").getByRole("heading")).toHaveText(
    "Are you sure want to delete this Project (Updated Project)?",
  );
  expect((await page.getByRole("dialog").boundingBox())?.width).toBe(720);
  expect((await page.getByRole("dialog").boundingBox())?.height).toBeLessThanOrEqual(210);
  await page.getByRole("dialog").getByRole("button", { name: "Cancel", exact: true }).click();
  await expect(updated.getByRole("button", { name: "Delete", exact: true })).toBeFocused();
  await updated.getByRole("button", { name: "Delete", exact: true }).click();
  await page.getByRole("dialog").getByRole("button", { name: "Delete", exact: true }).click();
  await expect(updated).toHaveCount(0);
  await page
    .getByRole("row")
    .filter({ hasText: "Catalog App" })
    .getByRole("button", { name: "Delete", exact: true })
    .click();
  await page.getByRole("dialog").getByRole("button", { name: "Delete", exact: true }).click();
  await expect(page.getByRole("alert")).toHaveText("This Project still has Active Ticket");
});
