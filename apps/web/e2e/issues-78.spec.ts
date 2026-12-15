import { expect, test } from "@playwright/test";
import { stubAuthenticatedSession } from "./fixtures/session";
import { expectInlineDuplicate, fillDuplicateUser } from "./fixtures/user-validation";
import { stubUsers } from "./fixtures/users";

test.beforeEach(async ({ page }) => {
  await stubAuthenticatedSession(page);
  await stubUsers(page);
  await page.route("**/api/v1/notifications/unread-count", (route) =>
    route.fulfill({ json: { data: { count: 0 } } }),
  );
});

for (const width of [1440, 390]) {
  test(`Add User duplicate errors sit below the inputs at ${width}px (AC-01.11, AC-01.16)`, async ({
    page,
  }) => {
    await page.setViewportSize({ width, height: 939 });
    await page.goto("/users");
    await fillDuplicateUser(page);
    await expect(
      page.getByRole("dialog").getByLabel("Role", { exact: true }).locator("option:checked"),
    ).toHaveText("Select Role");
    await page.getByRole("button", { name: "Create", exact: true }).click();
    await expectInlineDuplicate(page, "Username", "Username was already existed");
    await expect(page.getByLabel("Email", { exact: true })).toHaveValue("fresh@example.test");
    await page.screenshot({
      path: `../../docs/evidence/issues-78-80/username-${width}.png`,
      fullPage: true,
    });
    await page.getByLabel("Username", { exact: true }).fill("freshuser");
    await page.getByLabel("Email", { exact: true }).fill("xyz123@example.com");
    await page.getByRole("button", { name: "Create", exact: true }).click();
    await expectInlineDuplicate(page, "Email", "Email was already existed");
    await expect(page.getByLabel("Username", { exact: true })).toHaveValue("freshuser");
    await page.screenshot({
      path: `../../docs/evidence/issues-78-80/email-${width}.png`,
      fullPage: true,
    });
  });
}

test("issue #78 disables self role but permits profile edits without submitting roleId (AC-01.05, AC-01.06)", async ({
  page,
}) => {
  await page.goto("/users");
  await page
    .getByRole("row")
    .filter({ hasText: "admin@ppu.test" })
    .getByRole("button", { name: "Update", exact: true })
    .click();
  const dialog = page.getByRole("dialog");
  await expect(dialog.getByLabel("Role", { exact: true })).toBeDisabled();
  await expect(dialog.getByLabel("Role", { exact: true })).toHaveValue("admin");
  await expect(
    dialog.getByText("Tidak dapat mengubah role akun sendiri", { exact: true }),
  ).toBeVisible();
  await dialog.getByLabel("Name", { exact: true }).fill("Admin Profile Edit");
  await page.screenshot({
    path: "../../docs/evidence/issues-78-80/self-role-disabled.png",
    fullPage: true,
  });
  const patched = page.waitForResponse((response) => response.request().method() === "PATCH");
  await dialog.getByRole("button", { name: "Update", exact: true }).click();
  expect((await patched).request().postDataJSON()).not.toHaveProperty("roleId");
  await expect(page.getByRole("status")).toHaveText("User was Updated");
  await expect(page).toHaveURL(/\/users$/);
});
