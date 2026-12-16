import { expect, test } from "@playwright/test";
import { stubAuthenticatedSession } from "./fixtures/session";
import { stubUsers } from "./fixtures/users";

test.beforeEach(async ({ page }) => {
  await stubAuthenticatedSession(page);
  await stubUsers(page);
});

test("user create, edit, cancel and delete (AC-01.01-10, AC-01.13)", async ({ page }) => {
  await page.goto("/users");
  await expect(page.getByRole("heading", { name: "All User" })).toBeVisible();
  await page.getByRole("button", { name: "Add User", exact: true }).click();
  await page.getByRole("button", { name: "Cancel", exact: true }).click();
  await expect(page.getByRole("dialog")).toHaveCount(0);
  await page.getByRole("button", { name: "Add User", exact: true }).click();
  await page.getByLabel("Username", { exact: true }).fill("abc123");
  await page.getByLabel("Email", { exact: true }).fill("abc123@example.com");
  await page.getByLabel("Name", { exact: true }).fill("User Test");
  await page.getByLabel("Password", { exact: true }).fill("Password123");
  await page.getByLabel("Confirm Password", { exact: true }).fill("Password123");
  await page
    .getByLabel("Division", { exact: true })
    .last()
    .selectOption({ label: "Business Analyst" });
  await page.getByRole("button", { name: "Create", exact: true }).click();
  await expect(page.getByRole("status")).toHaveText("New User Added");
  const row = page.getByRole("row").filter({ hasText: "abc123" });
  await expect(row.getByRole("cell").first()).toHaveText(/^[0-9a-f-]{36}$/);
  await expect(row).toContainText("User Test");
  await expect(row).toContainText("User");
  await row.getByRole("button", { name: "Update", exact: true }).click();
  await expect(page.getByLabel("Division", { exact: true }).last()).toHaveValue("Business Analyst");
  await expect(page.getByLabel("Password", { exact: true })).toHaveCount(0);
  await page.getByRole("button", { name: "Cancel", exact: true }).click();
  await row.getByRole("button", { name: "Update", exact: true }).click();
  await page.getByLabel("Name", { exact: true }).fill("Test User");
  await page.getByRole("button", { name: "Update", exact: true }).last().click();
  await expect(row).toContainText("Test User");
  await row.getByRole("button", { name: "Delete", exact: true }).click();
  await expect(page.getByRole("dialog").getByRole("heading")).toHaveText(
    "Are you sure want to delete this user (Test User)?",
  );
  await page.getByRole("dialog").getByRole("button", { name: "Cancel", exact: true }).click();
  await expect(row.getByRole("button", { name: "Delete", exact: true })).toBeFocused();
  await expect(row).toBeVisible();
  await row.getByRole("button", { name: "Delete", exact: true }).click();
  await page.getByRole("dialog").getByRole("button", { name: "Delete", exact: true }).click();
  await expect(row).toHaveCount(0);
  await expect(page.getByRole("status")).toHaveText("User was Deleted");
});
test("user validation and deletion guards (AC-01.11-12, AC-01.14-16)", async ({ page }) => {
  await page.goto("/users");
  await expect(
    page
      .getByRole("row")
      .filter({ hasText: "admin@ppu.test" })
      .getByRole("button", { name: "Delete" }),
  ).toBeDisabled();
  await page
    .getByRole("row")
    .filter({ hasText: "xyz123@example.com" })
    .getByRole("button", { name: "Delete" })
    .click();
  await page.getByRole("dialog").getByRole("button", { name: "Delete", exact: true }).click();
  await expect(page.getByRole("alert")).toHaveText("Failed to Delete User");
  await page.getByRole("dialog").getByRole("button", { name: "Cancel", exact: true }).click();
  await page.getByRole("button", { name: "Add User", exact: true }).click();
  await page.getByRole("button", { name: "Create", exact: true }).click();
  await expect(page.getByText("Username is Required", { exact: true })).toBeVisible();
  await page.getByLabel("Username", { exact: true }).fill("xyz123");
  await page.getByLabel("Name", { exact: true }).fill("User Test");
  await page.getByLabel("Email", { exact: true }).fill("fresh@example.com");
  await page.getByLabel("Password", { exact: true }).fill("Password123");
  await page.getByLabel("Confirm Password", { exact: true }).fill("Password123");
  await page.getByLabel("Division", { exact: true }).last().selectOption({ label: "HR" });
  await page.getByRole("button", { name: "Create", exact: true }).click();
  await expect(page.getByRole("alert")).toHaveText("Username was already existed");
  await expect(page.getByLabel("Username", { exact: true })).toHaveValue("");
  await page.getByLabel("Username", { exact: true }).fill("unique");
  await page.getByLabel("Email", { exact: true }).fill("xyz123@example.com");
  await page.getByRole("button", { name: "Create", exact: true }).click();
  await expect(page.getByRole("alert")).toHaveText("Email was already existed");
  await expect(page.getByLabel("Email", { exact: true })).toHaveValue("");
});
