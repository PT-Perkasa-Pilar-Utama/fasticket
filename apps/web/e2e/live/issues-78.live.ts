import { expect, test } from "@playwright/test";
import { createUser, login, repository, search, state } from "./helpers";

test.beforeEach(async ({ page }) => {
  await login(page, (await state()).adminToken);
});

test("issue #78 real self profile edit omits roleId and retains the Admin session (AC-01.05, AC-01.06)", async ({
  page,
}, testInfo) => {
  const account = await state();
  await page.goto("/users");
  await search(page, account.adminEmail);
  const row = page.getByRole("row").filter({ hasText: account.adminEmail });
  await row.getByRole("button", { name: "Update", exact: true }).click();
  const dialog = page.getByRole("dialog");
  await expect(dialog.getByLabel("Role", { exact: true })).toBeDisabled();
  await expect(
    dialog.getByText("Tidak dapat mengubah role akun sendiri", { exact: true }),
  ).toBeVisible();
  await dialog.getByLabel("Name", { exact: true }).fill("Admin Session Retained");
  const pending = page.waitForResponse(
    (r) => r.request().method() === "PATCH" && r.url().includes(account.adminId),
  );
  await dialog.getByRole("button", { name: "Update", exact: true }).click();
  const response = await pending;
  expect(response.status()).toBe(200);
  expect(response.request().postDataJSON()).not.toHaveProperty("roleId");
  await expect(page.getByRole("status")).toHaveText("User was Updated");
  expect((await page.request.get("/api/v1/auth/me")).status()).toBe(200);
  const stored = JSON.parse(await repository("inspect", account.adminId));
  expect(stored.role).toBe("Admin");
  expect(stored.sessionCount).toBeGreaterThan(0);
  expect(stored.audits).toContain("user.updated");
  await page.reload();
  await expect(page).toHaveURL(/\/users$/);
  await expect(page.getByRole("button", { name: "Account menu" })).toContainText(
    "Admin Session Retained",
  );
  await page.screenshot({ path: testInfo.outputPath("self-profile-live.png"), fullPage: true });
});

test("issue #78 real role edit revokes only the other user's sessions and audits the update (AC-01.06)", async ({
  page,
}, testInfo) => {
  await page.goto("/users");
  const user = await createUser(page, "issue78_other");
  await repository("session", user.id);
  await search(page, "issue78_other");
  const row = page.getByRole("row").filter({ hasText: "issue78_other@example.test" });
  await row.getByRole("button", { name: "Update", exact: true }).click();
  const dialog = page.getByRole("dialog");
  await expect(dialog.getByLabel("Role", { exact: true })).toBeEnabled();
  await dialog.getByLabel("Role", { exact: true }).selectOption({ label: "Agent" });
  const pending = page.waitForResponse(
    (r) => r.request().method() === "PATCH" && r.url().includes(user.id),
  );
  await dialog.getByRole("button", { name: "Update", exact: true }).click();
  expect((await pending).status()).toBe(200);
  await expect(page.getByRole("status")).toHaveText("User was Updated");
  const stored = JSON.parse(await repository("inspect", user.id));
  expect(stored.role).toBe("Agent");
  expect(stored.sessionCount).toBe(0);
  expect(stored.audits).toContain("user.updated");
  expect((await page.request.get("/api/v1/auth/me")).status()).toBe(200);
  await page.screenshot({ path: testInfo.outputPath("other-role-live.png"), fullPage: true });
});
