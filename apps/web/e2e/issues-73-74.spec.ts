import { expect, test } from "@playwright/test";
import { stubIssueDashboard } from "./fixtures/issue-dashboard";
import { stubAuthenticatedSession } from "./fixtures/session";
import { expectStatusGeometry } from "./fixtures/status-geometry";
import { stubUsers } from "./fixtures/users";

for (const width of [1280, 1366, 1440, 1536, 1600, 1620, 1680, 1920]) {
  test(
    "issue #73 status layout at " + width + "px, effective 100/125/150% zoom (AC-15.01)",
    async ({ page }) => {
      await stubIssueDashboard(page);
      await page.goto("/");
      await expect(page.getByLabel("Total Tickets", { exact: true })).toHaveText("17");
      for (const zoom of [1, 1.25, 1.5]) {
        const cssWidth = Math.floor(width / zoom);
        await page.setViewportSize({ width: cssWidth, height: Math.floor(900 / zoom) });
        const rows = await expectStatusGeometry(page);
        if (cssWidth >= 1680) expect(rows).toBe(1);
        else expect(rows).toBeGreaterThan(1);
      }
    },
  );
}
for (const size of [
  { width: 1366, height: 768 },
  { width: 1440, height: 900 },
  { width: 1920, height: 900 },
]) {
  test(
    "issue #73 reference geometry " + size.width + "x" + size.height + " (AC-15.01)",
    async ({ page }) => {
      await stubIssueDashboard(page);
      await page.setViewportSize(size);
      await page.goto("/");
      await expect(page.getByLabel("Total Tickets", { exact: true })).toHaveText("17");
      await expectStatusGeometry(page);
      await page.screenshot({
        path: "../../docs/evidence/issues-73-74/dashboard-after-" + size.width + ".png",
        fullPage: true,
      });
    },
  );
}

test("issue #74 unique role options and default create (AC-01.02-03, AC-01.13)", async ({
  page,
}) => {
  await stubAuthenticatedSession(page);
  await stubUsers(page);
  await page.route("**/api/v1/notifications/unread-count", (route) =>
    route.fulfill({ json: { data: { count: 0 } } }),
  );
  await page.goto("/users");
  await page.getByRole("button", { name: "Add User", exact: true }).click();
  const role = page.getByRole("dialog").getByLabel("Role", { exact: true });
  await expect(role.locator("option")).toHaveText([
    "Default (User)",
    "Admin",
    "Agent",
    "Head of Division",
    "User",
  ]);
  await expect(role).toHaveValue("");
  await page.screenshot({
    path: "../../docs/evidence/issues-73-74/roles-after-add.png",
    fullPage: true,
  });
  await page.getByLabel("Username", { exact: true }).fill("role7374");
  await page.getByLabel("Email", { exact: true }).fill("role7374@example.test");
  await page.getByLabel("Name", { exact: true }).fill("Role Regression");
  await page.getByLabel("Password", { exact: true }).fill("Password123!");
  await page.getByLabel("Confirm Password", { exact: true }).fill("Password123!");
  await page.getByRole("dialog").getByLabel("Division", { exact: true }).selectOption("HR");
  const created = page.waitForResponse(
    (r) => r.request().method() === "POST" && new URL(r.url()).pathname === "/api/v1/users",
  );
  await page.getByRole("button", { name: "Create", exact: true }).click();
  const response = await created;
  expect(response.request().postDataJSON()).not.toHaveProperty("roleId");
  expect((await response.json()).data.role.name).toBe("User");
});

test("issue #74 explicit role edit has no empty option (AC-01.05-06)", async ({ page }) => {
  await stubAuthenticatedSession(page);
  await stubUsers(page);
  await page.goto("/users");
  const role = page.getByRole("dialog").getByLabel("Role", { exact: true });
  const row = page.getByRole("row").filter({ hasText: "xyz123@example.com" });
  await row.getByRole("button", { name: "Update", exact: true }).click();
  await expect(role).toHaveValue("user");
  await expect(role.locator("option")).toHaveText(["Admin", "Agent", "Head of Division", "User"]);
  await expect(role.locator('option[value=""]')).toHaveCount(0);
  await role.selectOption({ label: "Agent" });
  await page.screenshot({
    path: "../../docs/evidence/issues-73-74/roles-after-edit.png",
    fullPage: true,
  });
  const patched = page.waitForResponse((r) => r.request().method() === "PATCH");
  await page.getByRole("dialog").getByRole("button", { name: "Update", exact: true }).click();
  expect((await patched).request().postDataJSON().roleId).toBe("agent");
  await expect(row.getByRole("cell", { name: "Agent", exact: true })).toBeVisible();
  await row.getByRole("button", { name: "Update", exact: true }).click();
  await expect(role).toHaveValue("agent");
});
