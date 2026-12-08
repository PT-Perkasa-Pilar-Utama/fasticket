import { expect, test } from "@playwright/test";
import { login, state } from "./helpers";

test.beforeEach(async ({ page }) => {
  await login(page, (await state()).adminToken);
});
test("real role CRUD and permission replacement persist after reload (AC-02.01-12)", async ({
  page,
}) => {
  await page.goto("/roles");
  await page.getByRole("button", { name: "Create Role", exact: true }).click();
  await page.getByRole("button", { name: "Cancel", exact: true }).click();
  await page.getByRole("button", { name: "Create Role", exact: true }).click();
  await page.getByLabel("Role Name").fill("Live Role");
  await page.getByLabel("Description", { exact: true }).fill("Persisted permissions");
  const group = page.getByRole("group", { name: "Ticket", exact: true });
  await group.getByLabel("Create", { exact: true }).check();
  const response = page.waitForResponse(
    (r) => new URL(r.url()).pathname === "/api/v1/roles" && r.request().method() === "POST",
  );
  await page.getByRole("button", { name: "Create", exact: true }).click();
  const created = await response;
  expect(created.status()).toBe(201);
  const id = (await created.json()).data.id;
  await page.reload();
  const card = page
    .locator("article")
    .filter({ has: page.getByRole("heading", { name: "Live Role", exact: true }) });
  await card.getByRole("button", { name: "View Permissions" }).click();
  await expect(group.getByLabel("Create", { exact: true })).toBeChecked();
  await expect(group.getByLabel("Create", { exact: true })).toBeDisabled();
  await page.getByRole("dialog").getByRole("button", { name: "Close", exact: true }).last().click();
  await card.getByRole("button", { name: "Update", exact: true }).click();
  await page.getByRole("button", { name: "Cancel", exact: true }).click();
  await card.getByRole("button", { name: "Update", exact: true }).click();
  await group.getByLabel("Create", { exact: true }).uncheck();
  await group.getByLabel("Read", { exact: true }).check();
  await page.getByRole("dialog").getByRole("button", { name: "Update", exact: true }).click();
  await expect(page.getByRole("status")).toHaveText("Role was Updated");
  await page.reload();
  const persisted = await page.request.get(`/api/v1/roles/${id}`);
  expect(persisted.status()).toBe(200);
  expect((await persisted.json()).data.permissionKeys).toEqual(["ticket.read"]);
  await card.getByRole("button", { name: "Delete", exact: true }).click();
  await page.getByRole("dialog").getByRole("button", { name: "Cancel", exact: true }).click();
  await expect(card).toBeVisible();
  await card.getByRole("button", { name: "Delete", exact: true }).click();
  await page.getByRole("dialog").getByRole("button", { name: "Delete", exact: true }).click();
  await expect(card).toHaveCount(0);
  await page.reload();
  await expect(card).toHaveCount(0);
  expect((await page.request.get(`/api/v1/roles/${id}`)).status()).toBe(404);
  await page.screenshot({ path: "../../docs/evidence/FE-S1-02-live.png", fullPage: true });
});
test("system role and real permission middleware reject forbidden mutation (AC-02.09-10)", async ({
  page,
}) => {
  await page.goto("/roles");
  const admin = page
    .locator("article")
    .filter({ has: page.getByRole("heading", { name: "Admin", exact: true }) });
  await expect(admin.getByRole("button", { name: "Delete", exact: true })).toBeDisabled();
  const roles = await (await page.request.get("/api/v1/roles")).json();
  const id = roles.data.find((r: { name: string }) => r.name === "Admin").id;
  expect(
    (
      await page.request.delete(`/api/v1/roles/${id}`, {
        headers: { origin: "http://127.0.0.1:6174" },
      })
    ).status(),
  ).toBe(409);
  await login(page, (await state()).userToken);
  await page.goto("/roles");
  await expect(page.getByRole("alert")).toHaveText("Anda tidak memiliki akses.");
  expect(
    (
      await page.request.post("/api/v1/roles", {
        headers: { origin: "http://127.0.0.1:6174" },
        data: { name: "Forbidden Role", description: "", permissionKeys: [] },
      })
    ).status(),
  ).toBe(403);
});
