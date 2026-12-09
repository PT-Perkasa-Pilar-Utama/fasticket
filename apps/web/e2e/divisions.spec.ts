import { expect, type Page, test } from "@playwright/test";
import { IN_USE_DIVISION, IN_USE_MESSAGE, stubDivisions } from "./fixtures/divisions";
import { stubAuthenticatedSession } from "./fixtures/session";

const rowOf = (page: Page, name: string) => page.getByRole("row").filter({ hasText: name });
const dialog = (page: Page) => page.getByRole("dialog");
const nameField = (page: Page) => page.getByLabel("Division Name");

test("AC-03.01 admin opens Division Management from the menu and searches the list", async ({
  page,
}) => {
  await stubAuthenticatedSession(page);
  await stubDivisions(page);
  await page.goto("/");
  await page.getByRole("link", { name: "Division Management" }).click();
  await expect(page).toHaveURL(/\/divisions$/);
  await expect(page.getByRole("heading", { name: "Division Management" })).toBeVisible();
  await expect(page.getByRole("columnheader")).toHaveText(["ID", "Division Name", "Actions"]);
  await expect(page.locator("tbody tr")).toHaveCount(6);
  await page.getByPlaceholder("Search keywords").fill("infra");
  await page.getByRole("button", { name: "Apply Filter" }).click();
  await expect(page.locator("tbody tr")).toHaveCount(1);
  await page.getByPlaceholder("Search keywords").fill("zzz");
  await page.getByRole("button", { name: "Apply Filter" }).click();
  await expect(page.getByText("Tidak ada data untuk ditampilkan.")).toBeVisible();
});

test("AC-03.01 a role that can only read divisions opens the list without mutation controls", async ({
  page,
}) => {
  await stubAuthenticatedSession(page, "User");
  await stubDivisions(page);
  await page.goto("/");
  await page.getByRole("link", { name: "Division Management" }).click();
  await expect(page).toHaveURL(/\/divisions$/);
  await expect(page.getByRole("heading", { name: "Division Management" })).toBeVisible();
  await expect(page.locator("tbody tr")).toHaveCount(6);
  await expect(page.getByRole("button", { name: "New Division", exact: true })).toHaveCount(0);
  for (const button of await page.getByRole("button", { name: "Update", exact: true }).all()) {
    await expect(button).toBeDisabled();
  }
  for (const button of await page.getByRole("button", { name: "Delete", exact: true }).all()) {
    await expect(button).toBeDisabled();
  }
});

test.describe("division actions", () => {
  test.beforeEach(async ({ page }) => {
    await stubAuthenticatedSession(page);
  });

  test("AC-03.02 shows the Add Division modal", async ({ page }) => {
    await stubDivisions(page);
    await page.goto("/divisions");
    await page.getByRole("button", { name: "New Division", exact: true }).click();
    await expect(dialog(page).getByRole("heading", { name: "Add Division" })).toBeVisible();
    await expect(dialog(page).getByText("Please fill information to add division")).toBeVisible();
    await expect(nameField(page)).toHaveValue("");
    await expect(dialog(page).getByRole("button", { name: "Create", exact: true })).toBeVisible();
  });

  test("AC-03.03 creates a division and shows it first", async ({ page }) => {
    const calls = await stubDivisions(page);
    await page.goto("/divisions");
    await page.getByRole("button", { name: "New Division", exact: true }).click();
    await nameField(page).fill("Finance");
    await dialog(page).getByRole("button", { name: "Create", exact: true }).click();
    await expect(page.getByRole("status")).toHaveText("New Division Added");
    await expect(dialog(page)).toHaveCount(0);
    await expect(page.locator("tbody tr").first()).toContainText("Finance");
    expect(calls.bodies).toEqual([{ name: "Finance" }]);
  });

  test("AC-03.03 refuses an empty or too short name before calling the API", async ({ page }) => {
    const calls = await stubDivisions(page);
    await page.goto("/divisions");
    await page.getByRole("button", { name: "New Division", exact: true }).click();
    await dialog(page).getByRole("button", { name: "Create", exact: true }).click();
    await expect(dialog(page).getByRole("alert")).toHaveText("Division Name is Required");
    await nameField(page).fill("A");
    await dialog(page).getByRole("button", { name: "Create", exact: true }).click();
    await expect(dialog(page).getByRole("alert")).toHaveText(
      "Division Name must be 2 to 120 characters",
    );
    expect(calls.post).toBe(0);
  });

  test("AC-03.04 cancels creating a division", async ({ page }) => {
    const calls = await stubDivisions(page);
    await page.goto("/divisions");
    await page.getByRole("button", { name: "New Division", exact: true }).click();
    await nameField(page).fill("Finance");
    await dialog(page).getByRole("button", { name: "Cancel", exact: true }).click();
    await expect(dialog(page)).toHaveCount(0);
    await expect(rowOf(page, "Finance")).toHaveCount(0);
    expect(calls.post).toBe(0);
  });

  test("AC-03.05 shows the Edit Division modal with the current name", async ({ page }) => {
    await stubDivisions(page);
    await page.goto("/divisions");
    await rowOf(page, "Marketing").getByRole("button", { name: "Update", exact: true }).click();
    await expect(dialog(page).getByRole("heading", { name: "Edit Division" })).toBeVisible();
    await expect(dialog(page).getByText("Edit the information for this division")).toBeVisible();
    await expect(nameField(page)).toHaveValue("Marketing");
  });

  test("AC-03.06 updates a division", async ({ page }) => {
    const calls = await stubDivisions(page);
    await page.goto("/divisions");
    await rowOf(page, "Marketing").getByRole("button", { name: "Update", exact: true }).click();
    await nameField(page).fill("Digital Marketing");
    await dialog(page).getByRole("button", { name: "Update", exact: true }).click();
    await expect(page.getByRole("status")).toHaveText("Division was Updated");
    await expect(rowOf(page, "Digital Marketing")).toHaveCount(1);
    await expect(rowOf(page, "Marketing").filter({ hasNotText: "Digital" })).toHaveCount(0);
    expect(calls.bodies).toEqual([{ name: "Digital Marketing" }]);
  });

  test("AC-03.07 asks for confirmation before deleting", async ({ page }) => {
    await stubDivisions(page);
    await page.goto("/divisions");
    await rowOf(page, "Marketing").getByRole("button", { name: "Delete", exact: true }).click();
    await expect(dialog(page).getByRole("heading")).toHaveText(
      "Are you sure want to delete this Division (Marketing)?",
    );
  });

  test("AC-03.08 deletes a division after confirmation", async ({ page }) => {
    const calls = await stubDivisions(page);
    await page.goto("/divisions");
    await rowOf(page, "Marketing").getByRole("button", { name: "Delete", exact: true }).click();
    await dialog(page).getByRole("button", { name: "Delete", exact: true }).click();
    await expect(page.getByRole("status")).toHaveText("Division was Deleted");
    await expect(rowOf(page, "Marketing")).toHaveCount(0);
    expect(calls.delete).toBe(1);
  });

  test("AC-03.09 cancels deleting a division", async ({ page }) => {
    const calls = await stubDivisions(page);
    await page.goto("/divisions");
    const marketing = rowOf(page, "Marketing");
    await marketing.getByRole("button", { name: "Delete", exact: true }).click();
    await dialog(page).getByRole("button", { name: "Cancel", exact: true }).click();
    await expect(dialog(page)).toHaveCount(0);
    await expect(marketing).toHaveCount(1);
    expect(calls.delete).toBe(0);
  });

  test("AC-03.10 keeps a division that still has users and shows the error", async ({ page }) => {
    const calls = await stubDivisions(page);
    await page.goto("/divisions");
    await rowOf(page, IN_USE_DIVISION).getByRole("button", { name: "Delete", exact: true }).click();
    await dialog(page).getByRole("button", { name: "Delete", exact: true }).click();
    await expect(dialog(page).getByRole("alert")).toHaveText(IN_USE_MESSAGE);
    await expect(page.getByRole("status")).toHaveCount(0);
    await dialog(page).getByRole("button", { name: "Cancel", exact: true }).click();
    await expect(rowOf(page, IN_USE_DIVISION)).toHaveCount(1);
    expect(calls.delete).toBe(1);
  });
});
