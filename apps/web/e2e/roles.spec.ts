import { expect, test } from "@playwright/test";
import { stubRoles } from "./fixtures/roles";
import { stubAuthenticatedSession } from "./fixtures/session";

test.beforeEach(async ({ page }) => {
  await stubAuthenticatedSession(page);
  await stubRoles(page);
  await page.route("**/api/v1/notifications/unread-count", (route) =>
    route.fulfill({ json: { data: { count: 0 } } }),
  );
});

test("role matrix, create, view, edit, cancel, delete (AC-02.01-12)", async ({ page }) => {
  await page.goto("/roles");
  await expect(page.getByRole("heading", { name: "All Roles" })).toBeVisible();
  await expect(page.locator("article").getByText(/^No\.\s*\d+/)).toHaveCount(0);
  await page.getByRole("button", { name: "Create Role", exact: true }).click();
  await expect(page.getByRole("heading", { name: "Add Role", exact: true })).toBeVisible();
  await expect(page.getByRole("group", { name: "Role", exact: true })).toBeVisible();
  const dialog = page.getByRole("dialog");
  expect((await dialog.boundingBox())?.width).toBe(720);
  expect((await dialog.boundingBox())?.height).toBeLessThanOrEqual(760);
  const ticket = dialog.getByRole("group", { name: "Ticket", exact: true });
  const create = await ticket.getByLabel("Create", { exact: true }).boundingBox();
  const read = await ticket.getByLabel("Read", { exact: true }).boundingBox();
  const special = await ticket.getByLabel("assign_member", { exact: true }).boundingBox();
  expect(read?.y).toBe(create?.y);
  expect(special?.y).toBe(create?.y);
  const priority = await ticket.getByLabel("set_priority", { exact: true }).boundingBox();
  expect(priority?.y).toBeGreaterThan(create?.y ?? 0);
  await dialog.screenshot({ path: "../../docs/evidence/FE-role-review-add.png" });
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
  await expect(page.getByRole("heading", { name: "View Permission" })).toBeVisible();
  await expect(page.getByRole("checkbox").first()).toBeChecked();
  await expect(page.getByRole("checkbox").first()).toBeDisabled();
  await expect(dialog.getByRole("textbox")).toHaveCount(0);
  await expect(dialog.locator("dd").first()).toHaveText("Head of Sales");
  await dialog.screenshot({ path: "../../docs/evidence/FE-role-review-view.png" });
  expect(
    await dialog
      .getByRole("checkbox")
      .first()
      .evaluate((input) => getComputedStyle(input).backgroundColor),
  ).toBe("rgb(56, 79, 216)");
  await page.getByRole("button", { name: "Close", exact: true }).last().click();
  await card.getByRole("button", { name: "Update", exact: true }).click();
  await dialog.screenshot({ path: "../../docs/evidence/FE-role-review-edit.png" });
  await page.getByRole("button", { name: "Cancel", exact: true }).click();
  await card.getByRole("button", { name: "Update", exact: true }).click();
  await page.getByLabel("assign_member", { exact: true }).check();
  await page.getByRole("button", { name: "Update", exact: true }).last().click();
  await expect(page.getByRole("status")).toHaveText("Role was Updated");
  await page.getByRole("button", { name: "Close notification", exact: true }).click();
  await expect(page.getByRole("status")).toHaveCount(0);
  await card.getByRole("button", { name: "Delete", exact: true }).click();
  await page.getByRole("dialog").getByRole("button", { name: "Cancel", exact: true }).click();
  await expect(card.getByRole("button", { name: "Delete", exact: true })).toBeFocused();
  await expect(card).toBeVisible();
  await card.getByRole("button", { name: "Delete", exact: true }).click();
  await page.getByRole("dialog").getByRole("button", { name: "Delete", exact: true }).click();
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

test("Admin update keeps the session when permissions are unchanged", async ({ page }) => {
  const permissionWrites: string[] = [];
  page.on("request", (request) => {
    if (request.method() === "PUT" && request.url().includes("/permissions")) {
      permissionWrites.push(request.url());
    }
  });
  await page.goto("/roles");
  const card = page
    .locator("article")
    .filter({ has: page.getByRole("heading", { name: "Admin", exact: true }) });
  for (const description of [undefined, "Updated admin description"]) {
    await card.getByRole("button", { name: "Update", exact: true }).click();
    if (description) await page.getByLabel("Description", { exact: true }).fill(description);
    await page.getByRole("dialog").getByRole("button", { name: "Update", exact: true }).click();
    await expect(page.getByRole("status")).toHaveText("Role was Updated");
    await expect(page).toHaveURL(/\/roles$/);
    if (description) await expect(card).toContainText(description);
    await page.getByRole("button", { name: "Close notification", exact: true }).click();
  }
  expect(permissionWrites).toHaveLength(0);
});

test("own permission update shows success after required re-login", async ({ page }) => {
  await page.goto("/roles");
  const card = page
    .locator("article")
    .filter({ has: page.getByRole("heading", { name: "Admin", exact: true }) });
  await card.getByRole("button", { name: "Update", exact: true }).click();
  await page
    .getByRole("group", { name: "Ticket", exact: true })
    .getByLabel("Create", { exact: true })
    .uncheck();
  await page.getByRole("dialog").getByRole("button", { name: "Update", exact: true }).click();
  await expect(page).toHaveURL(/\/login$/);
  await expect(page.getByRole("status")).toHaveText("Role was Updated");
  await expect(page.getByRole("status")).toHaveCount(0, { timeout: 5000 });
  await page.reload();
  await expect(page.getByRole("status")).toHaveCount(0);
});

test("failed permission update stays in the dialog without success", async ({ page }) => {
  await page.route("**/api/v1/roles/admin/permissions", (route) =>
    route.fulfill({
      status: 403,
      json: { error: { code: "FORBIDDEN", message: "Akses ditolak." } },
    }),
  );
  await page.goto("/roles");
  const card = page
    .locator("article")
    .filter({ has: page.getByRole("heading", { name: "Admin", exact: true }) });
  await card.getByRole("button", { name: "Update", exact: true }).click();
  await page
    .getByRole("group", { name: "Ticket", exact: true })
    .getByLabel("Create", { exact: true })
    .uncheck();
  await page.getByRole("dialog").getByRole("button", { name: "Update", exact: true }).click();
  await expect(page.getByRole("dialog").getByRole("alert")).toHaveText("Akses ditolak.");
  await expect(page).toHaveURL(/\/roles$/);
  await expect(page.getByRole("status")).toHaveCount(0);
});
