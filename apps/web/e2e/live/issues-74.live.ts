import { expect, type Locator, test } from "@playwright/test";
import { fillUser, login, repository, search, state } from "./helpers";

async function expectDefaultRole(role: Locator) {
  await expect(role.locator("option")).toHaveText([
    "Default (User)",
    "Admin",
    "Agent",
    "Head of Division",
    "User",
  ]);
  await expect(role).toHaveValue("");
}

test("issue #74 defaults User and persists explicit role edit through API/database (AC-01.02-03, AC-01.05-06, AC-01.13)", async ({
  page,
}, testInfo) => {
  await login(page, (await state()).adminToken);
  await page.goto("/users");
  await page.getByRole("button", { name: "Add User", exact: true }).click();
  const role = page.getByRole("dialog").getByLabel("Role", { exact: true });
  await expectDefaultRole(role);
  await fillUser(page, "issue74_role");
  const pending = page.waitForResponse(
    (r) => new URL(r.url()).pathname === "/api/v1/users" && r.request().method() === "POST",
  );
  await page.getByRole("button", { name: "Create", exact: true }).click();
  const created = await pending;
  expect(created.status()).toBe(201);
  expect(created.request().postDataJSON()).not.toHaveProperty("roleId");
  const user = (await created.json()).data;
  expect(user.role.name).toBe("User");
  expect(JSON.parse(await repository("inspect", user.id)).role).toBe("User");
  await page.reload();
  await search(page, "issue74_role");
  const row = page.getByRole("row").filter({ hasText: "issue74_role@example.test" });
  await row.getByRole("button", { name: "Update", exact: true }).click();
  await expect(role).toHaveValue(user.role.id);
  await expect(role.locator('option[value=""]')).toHaveCount(0);
  await expect(role.locator("option")).toHaveText(["Admin", "Agent", "Head of Division", "User"]);
  await role.selectOption({ label: "Agent" });
  const agentId = await role.inputValue();
  const patch = page.waitForResponse(
    (r) => r.request().method() === "PATCH" && r.url().includes(user.id),
  );
  await page.getByRole("dialog").getByRole("button", { name: "Update", exact: true }).click();
  const updated = await patch;
  expect(updated.status()).toBe(200);
  expect(updated.request().postDataJSON().roleId).toBe(agentId);
  const stored = JSON.parse(await repository("inspect", user.id));
  expect(stored.role).toBe("Agent");
  expect(stored.audits).toContain("user.updated");
  await page.reload();
  await search(page, "issue74_role");
  await row.getByRole("button", { name: "Update", exact: true }).click();
  await expect(role).toHaveValue(agentId);
  await page.screenshot({ path: testInfo.outputPath("role-live-edit.png"), fullPage: true });
});
