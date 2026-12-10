import { expect, type Page, test } from "@playwright/test";
import {
  CATEGORY_NAMES,
  IN_USE_CATEGORY,
  IN_USE_MESSAGE,
  stubCategories,
} from "./fixtures/categories";
import { stubAuthenticatedSession } from "./fixtures/session";

const rowOf = (page: Page, name: string) => page.getByRole("row").filter({ hasText: name });
const dialog = (page: Page) => page.getByRole("dialog");
const nameField = (page: Page) => page.getByLabel("Category Name");
const search = (page: Page) => page.getByPlaceholder("Search keywords");

test("AC-05.01 admin opens Category Management from the menu, pages and searches the list", async ({
  page,
}) => {
  await stubAuthenticatedSession(page);
  await stubCategories(page);
  await page.goto("/");
  await page.getByRole("link", { name: "Category Management" }).click();
  await expect(page).toHaveURL(/\/categories$/);
  await expect(page.getByRole("heading", { name: "Category Management" })).toBeVisible();
  await expect(page.getByRole("columnheader")).toHaveText(["No", "Category Name", "Actions"]);
  await expect(page.locator("tbody tr")).toHaveCount(7);
  await expect(page.locator("tbody tr").first().locator("td").first()).toHaveText("1");
  await expect(page.getByText(`Showing 1-7 of ${CATEGORY_NAMES.length} records`)).toBeVisible();
  await page.getByRole("button", { name: "Page 2" }).click();
  await expect(page.locator("tbody tr")).toHaveCount(2);
  await expect(page.locator("tbody tr").first().locator("td").first()).toHaveText("8");
  await search(page).fill("net");
  await expect(page.locator("tbody tr")).toHaveCount(1);
  await search(page).fill("zzz");
  await expect(page.getByText("Tidak ada data untuk ditampilkan.")).toBeVisible();
});

test("AC-05.01 a role that can only read categories opens the list without mutation controls", async ({
  page,
}) => {
  await page.route("**/api/v1/auth/me", (route) =>
    route.fulfill({
      json: {
        data: {
          id: "reader",
          username: "reader",
          name: "Reader",
          role: { id: "user", name: "User" },
          division: { id: "Infrastructure", name: "Infrastructure" },
          permissions: ["ticket.read", "category.read"],
        },
      },
    }),
  );
  await stubCategories(page);
  await page.goto("/categories");
  await expect(page.getByRole("heading", { name: "Category Management" })).toBeVisible();
  await expect(page.locator("tbody tr")).toHaveCount(7);
  await expect(page.getByRole("button", { name: "New Category", exact: true })).toHaveCount(0);
  for (const button of await page.getByRole("button", { name: "Update", exact: true }).all())
    await expect(button).toBeDisabled();
  for (const button of await page.getByRole("button", { name: "Delete", exact: true }).all())
    await expect(button).toBeDisabled();
});

test.describe("category actions", () => {
  test.beforeEach(async ({ page }) => {
    await stubAuthenticatedSession(page);
  });

  test("AC-05.02 shows the Add Category modal", async ({ page }) => {
    await stubCategories(page);
    await page.goto("/categories");
    await page.getByRole("button", { name: "New Category", exact: true }).click();
    await expect(dialog(page).getByRole("heading", { name: "Add Category" })).toBeVisible();
    await expect(dialog(page).getByText("Please fill information to add category")).toBeVisible();
    await expect(nameField(page)).toHaveValue("");
    await expect(dialog(page).getByRole("button", { name: "Create", exact: true })).toBeVisible();
  });

  test("AC-05.03 creates a category and shows it first", async ({ page }) => {
    const calls = await stubCategories(page);
    await page.goto("/categories");
    await page.getByRole("button", { name: "New Category", exact: true }).click();
    await nameField(page).fill("Finance");
    await dialog(page).getByRole("button", { name: "Create", exact: true }).click();
    await expect(page.getByRole("status")).toHaveText("New Category Added");
    await expect(dialog(page)).toHaveCount(0);
    await expect(page.locator("tbody tr").first()).toContainText("Finance");
    expect(calls.bodies).toEqual([{ name: "Finance" }]);
  });

  test("AC-05.03 refuses an empty or too short name before calling the API", async ({ page }) => {
    const calls = await stubCategories(page);
    await page.goto("/categories");
    await page.getByRole("button", { name: "New Category", exact: true }).click();
    await dialog(page).getByRole("button", { name: "Create", exact: true }).click();
    await expect(dialog(page).getByRole("alert")).toHaveText("Category Name is Required");
    await nameField(page).fill("A");
    await dialog(page).getByRole("button", { name: "Create", exact: true }).click();
    await expect(dialog(page).getByRole("alert")).toHaveText(
      "Category Name must be 2 to 160 characters",
    );
    expect(calls.post).toBe(0);
  });

  test("AC-05.04 cancels creating a category", async ({ page }) => {
    const calls = await stubCategories(page);
    await page.goto("/categories");
    await page.getByRole("button", { name: "New Category", exact: true }).click();
    await nameField(page).fill("Finance");
    await dialog(page).getByRole("button", { name: "Cancel", exact: true }).click();
    await expect(dialog(page)).toHaveCount(0);
    await expect(rowOf(page, "Finance")).toHaveCount(0);
    expect(calls.post).toBe(0);
  });

  test("AC-05.05 shows the Edit Category modal with the current name", async ({ page }) => {
    await stubCategories(page);
    await page.goto("/categories");
    await rowOf(page, "Hardware").getByRole("button", { name: "Update", exact: true }).click();
    await expect(dialog(page).getByRole("heading", { name: "Edit Category" })).toBeVisible();
    await expect(dialog(page).getByText("Edit the information for this category")).toBeVisible();
    await expect(nameField(page)).toHaveValue("Hardware");
  });

  test("AC-05.06 updates a category", async ({ page }) => {
    const calls = await stubCategories(page);
    await page.goto("/categories");
    await rowOf(page, "Hardware").getByRole("button", { name: "Update", exact: true }).click();
    await nameField(page).fill("Hardware Support");
    await dialog(page).getByRole("button", { name: "Update", exact: true }).click();
    await expect(page.getByRole("status")).toHaveText("Category was Updated");
    await expect(rowOf(page, "Hardware Support")).toHaveCount(1);
    expect(calls.bodies).toEqual([{ name: "Hardware Support" }]);
  });

  test("AC-05.07 asks for confirmation before deleting", async ({ page }) => {
    await stubCategories(page);
    await page.goto("/categories");
    await rowOf(page, "Software").getByRole("button", { name: "Delete", exact: true }).click();
    await expect(dialog(page).getByRole("heading")).toHaveText(
      "Are you sure want to delete this Category (Software)?",
    );
  });

  test("AC-05.08 deletes a category after confirmation", async ({ page }) => {
    const calls = await stubCategories(page);
    await page.goto("/categories");
    await rowOf(page, "Software").getByRole("button", { name: "Delete", exact: true }).click();
    await dialog(page).getByRole("button", { name: "Delete", exact: true }).click();
    await expect(page.getByRole("status")).toHaveText("Category was Deleted");
    await expect(rowOf(page, "Software")).toHaveCount(0);
    expect(calls.delete).toBe(1);
  });

  test("AC-05.09 cancels deleting a category", async ({ page }) => {
    const calls = await stubCategories(page);
    await page.goto("/categories");
    const software = rowOf(page, "Software");
    await software.getByRole("button", { name: "Delete", exact: true }).click();
    await dialog(page).getByRole("button", { name: "Cancel", exact: true }).click();
    await expect(dialog(page)).toHaveCount(0);
    await expect(software).toHaveCount(1);
    expect(calls.delete).toBe(0);
  });

  test("AC-05.10 keeps a category that still has active tickets and shows the error", async ({
    page,
  }) => {
    const calls = await stubCategories(page);
    await page.goto("/categories");
    await rowOf(page, IN_USE_CATEGORY).getByRole("button", { name: "Delete", exact: true }).click();
    await dialog(page).getByRole("button", { name: "Delete", exact: true }).click();
    await expect(dialog(page).getByRole("alert")).toHaveText(IN_USE_MESSAGE);
    await expect(page.getByRole("status")).toHaveCount(0);
    await dialog(page).getByRole("button", { name: "Cancel", exact: true }).click();
    await expect(rowOf(page, IN_USE_CATEGORY)).toHaveCount(1);
    expect(calls.delete).toBe(1);
  });
});
