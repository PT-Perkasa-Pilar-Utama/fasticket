import { expect, type Page, test } from "@playwright/test";
import { login, state } from "./helpers";

const ORIGIN = "http://127.0.0.1:6174";
const created = `Live Division ${Date.now()}`;
const renamed = `${created} Renamed`;
const IN_USE_DIVISION = "HR";

async function search(page: Page, keyword: string) {
  await page.getByPlaceholder("Search keywords").fill(keyword);
  await page.getByRole("button", { name: "Apply Filter" }).click();
}
async function listed(page: Page, keyword: string): Promise<string[]> {
  const response = await page.request.get(
    `/api/v1/divisions?q=${encodeURIComponent(keyword)}&pageSize=100`,
  );
  expect(response.status()).toBe(200);
  return ((await response.json()).data as { name: string }[]).map((division) => division.name);
}
const rowOf = (page: Page, name: string) => page.getByRole("row").filter({ hasText: name });
const dialog = (page: Page) => page.getByRole("dialog");

test.beforeEach(async ({ page }) => {
  await login(page, (await state()).adminToken);
});
test("real division CRUD persists after reload and a division with users is refused (AC-03.01-10)", async ({
  page,
}) => {
  await page.goto("/divisions");
  await expect(page.getByRole("heading", { name: "Division Management" })).toBeVisible();
  await expect(page.getByRole("columnheader")).toHaveText(["ID", "Division Name", "Actions"]);
  await expect(rowOf(page, "Infrastructure")).toHaveCount(1);

  await page.getByRole("button", { name: "New Division", exact: true }).click();
  await expect(dialog(page).getByRole("heading", { name: "Add Division" })).toBeVisible();
  await page.getByLabel("Division Name").fill(created);
  await dialog(page).getByRole("button", { name: "Cancel", exact: true }).click();
  await expect(dialog(page)).toHaveCount(0);
  expect(await listed(page, created)).toEqual([]);

  await page.getByRole("button", { name: "New Division", exact: true }).click();
  await page.getByLabel("Division Name").fill(created);
  const creating = page.waitForResponse(
    (r) => new URL(r.url()).pathname === "/api/v1/divisions" && r.request().method() === "POST",
  );
  await dialog(page).getByRole("button", { name: "Create", exact: true }).click();
  expect((await creating).status()).toBe(201);
  await expect(page.getByRole("status")).toHaveText("New Division Added");
  await page.reload();
  await search(page, created);
  await expect(rowOf(page, created)).toHaveCount(1);
  expect(await listed(page, created)).toEqual([created]);

  await rowOf(page, created).getByRole("button", { name: "Update", exact: true }).click();
  await expect(dialog(page).getByRole("heading", { name: "Edit Division" })).toBeVisible();
  await expect(page.getByLabel("Division Name")).toHaveValue(created);
  await page.getByLabel("Division Name").fill(renamed);
  const updating = page.waitForResponse(
    (r) =>
      new URL(r.url()).pathname.startsWith("/api/v1/divisions/") &&
      r.request().method() === "PATCH",
  );
  await dialog(page).getByRole("button", { name: "Update", exact: true }).click();
  expect((await updating).status()).toBe(200);
  await expect(page.getByRole("status")).toHaveText("Division was Updated");
  await page.reload();
  await search(page, renamed);
  await expect(rowOf(page, renamed)).toHaveCount(1);
  expect(await listed(page, renamed)).toEqual([renamed]);

  await rowOf(page, renamed).getByRole("button", { name: "Delete", exact: true }).click();
  await expect(dialog(page).getByRole("heading")).toHaveText(
    `Are you sure want to delete this Division (${renamed})?`,
  );
  await dialog(page).getByRole("button", { name: "Cancel", exact: true }).click();
  await expect(rowOf(page, renamed)).toHaveCount(1);
  await rowOf(page, renamed).getByRole("button", { name: "Delete", exact: true }).click();
  const deleting = page.waitForResponse(
    (r) =>
      new URL(r.url()).pathname.startsWith("/api/v1/divisions/") &&
      r.request().method() === "DELETE",
  );
  await dialog(page).getByRole("button", { name: "Delete", exact: true }).click();
  expect((await deleting).status()).toBe(204);
  await expect(page.getByRole("status")).toHaveText("Division was Deleted");
  await page.reload();
  await search(page, renamed);
  await expect(page.getByText("Tidak ada data untuk ditampilkan.")).toBeVisible();
  expect(await listed(page, renamed)).toEqual([]);

  await search(page, IN_USE_DIVISION);
  await rowOf(page, IN_USE_DIVISION).getByRole("button", { name: "Delete", exact: true }).click();
  const refused = page.waitForResponse(
    (r) =>
      new URL(r.url()).pathname.startsWith("/api/v1/divisions/") &&
      r.request().method() === "DELETE",
  );
  await dialog(page).getByRole("button", { name: "Delete", exact: true }).click();
  const response = await refused;
  expect(response.ok()).toBe(false);
  expect((await response.json()).error.code).toBe("DIVISION_IN_USE");
  await expect(dialog(page).getByRole("alert")).toBeVisible();
  await page.screenshot({ path: "../../docs/evidence/FE-S1-03-live.png", fullPage: true });
  await dialog(page).getByRole("button", { name: "Cancel", exact: true }).click();
  await page.reload();
  await search(page, IN_USE_DIVISION);
  await expect(rowOf(page, IN_USE_DIVISION)).toHaveCount(1);
  expect(await listed(page, IN_USE_DIVISION)).toContain(IN_USE_DIVISION);
});
test("a role that can only read divisions opens the list without mutation controls or API writes (AC-03.01)", async ({
  page,
}) => {
  await login(page, (await state()).userToken);
  await page.goto("/");
  await page.getByRole("link", { name: "Division Management" }).click();
  await expect(page).toHaveURL(/\/divisions$/);
  await expect(page.getByRole("heading", { name: "Division Management" })).toBeVisible();
  await expect(rowOf(page, "Infrastructure")).toHaveCount(1);
  await expect(page.getByRole("button", { name: "New Division", exact: true })).toHaveCount(0);
  for (const button of await page.getByRole("button", { name: "Update", exact: true }).all()) {
    await expect(button).toBeDisabled();
  }
  for (const button of await page.getByRole("button", { name: "Delete", exact: true }).all()) {
    await expect(button).toBeDisabled();
  }
  expect(
    (
      await page.request.post("/api/v1/divisions", {
        headers: { origin: ORIGIN },
        data: { name: "Forbidden Division" },
      })
    ).status(),
  ).toBe(403);
});
