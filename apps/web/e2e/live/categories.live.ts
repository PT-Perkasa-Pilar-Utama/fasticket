import { expect, type Page, test } from "@playwright/test";
import { login, repository, state } from "./helpers";

const ORIGIN = "http://127.0.0.1:6174";
const stamp = Date.now();
const created = `Live Category ${stamp}`;
const renamed = `${created} Renamed`;
const linked = `Linked Category ${stamp}`;

const rowOf = (page: Page, name: string) => page.getByRole("row").filter({ hasText: name });
const dialog = (page: Page) => page.getByRole("dialog");
async function search(page: Page, keyword: string) {
  await page.getByPlaceholder("Search keywords").fill(keyword);
}
async function listed(page: Page, keyword: string): Promise<string[]> {
  const response = await page.request.get(
    `/api/v1/categories?q=${encodeURIComponent(keyword)}&pageSize=100`,
  );
  expect(response.status()).toBe(200);
  return ((await response.json()).data as { name: string }[]).map((category) => category.name);
}
async function create(page: Page, name: string): Promise<string> {
  await page.getByRole("button", { name: "New Category", exact: true }).click();
  await page.getByLabel("Category Name").fill(name);
  const response = page.waitForResponse(
    (r) => new URL(r.url()).pathname === "/api/v1/categories" && r.request().method() === "POST",
  );
  await dialog(page).getByRole("button", { name: "Create", exact: true }).click();
  const result = await response;
  expect(result.status()).toBe(201);
  return (await result.json()).data.id as string;
}

test.beforeEach(async ({ page }) => {
  await login(page, (await state()).adminToken);
});
test("real category CRUD persists after reload (AC-05.01-09)", async ({ page }) => {
  await page.goto("/categories");
  await expect(page.getByRole("heading", { name: "Category Management" })).toBeVisible();
  await expect(page.getByRole("columnheader")).toHaveText(["No", "Category Name", "Actions"]);
  await expect(rowOf(page, "Project Issue")).toHaveCount(1);

  await page.getByRole("button", { name: "New Category", exact: true }).click();
  await expect(dialog(page).getByRole("heading", { name: "Add Category" })).toBeVisible();
  await page.getByLabel("Category Name").fill(created);
  await dialog(page).getByRole("button", { name: "Cancel", exact: true }).click();
  await expect(dialog(page)).toHaveCount(0);
  expect(await listed(page, created)).toEqual([]);

  await create(page, created);
  await expect(page.getByRole("status")).toHaveText("New Category Added");
  await page.reload();
  await search(page, created);
  await expect(rowOf(page, created)).toHaveCount(1);
  expect(await listed(page, created)).toEqual([created]);

  await rowOf(page, created).getByRole("button", { name: "Update", exact: true }).click();
  await expect(dialog(page).getByRole("heading", { name: "Edit Category" })).toBeVisible();
  await expect(page.getByLabel("Category Name")).toHaveValue(created);
  await page.getByLabel("Category Name").fill(renamed);
  const updating = page.waitForResponse(
    (r) =>
      new URL(r.url()).pathname.startsWith("/api/v1/categories/") &&
      r.request().method() === "PATCH",
  );
  await dialog(page).getByRole("button", { name: "Update", exact: true }).click();
  expect((await updating).status()).toBe(200);
  await expect(page.getByRole("status")).toHaveText("Category was Updated");
  await page.reload();
  await search(page, renamed);
  await expect(rowOf(page, renamed)).toHaveCount(1);
  expect(await listed(page, renamed)).toEqual([renamed]);

  await rowOf(page, renamed).getByRole("button", { name: "Delete", exact: true }).click();
  await expect(dialog(page).getByRole("heading")).toHaveText(
    `Are you sure want to delete this Category (${renamed})?`,
  );
  await dialog(page).getByRole("button", { name: "Cancel", exact: true }).click();
  await expect(rowOf(page, renamed)).toHaveCount(1);
  await rowOf(page, renamed).getByRole("button", { name: "Delete", exact: true }).click();
  const deleting = page.waitForResponse(
    (r) =>
      new URL(r.url()).pathname.startsWith("/api/v1/categories/") &&
      r.request().method() === "DELETE",
  );
  await dialog(page).getByRole("button", { name: "Delete", exact: true }).click();
  expect((await deleting).status()).toBe(204);
  await expect(page.getByRole("status")).toHaveText("Category was Deleted");
  await page.reload();
  await search(page, renamed);
  await expect(page.getByText("Tidak ada data untuk ditampilkan.")).toBeVisible();
  expect(await listed(page, renamed)).toEqual([]);
});
test("active tickets block real deletion and a User cannot mutate categories (AC-05.10)", async ({
  page,
}) => {
  await page.goto("/categories");
  const id = await create(page, linked);
  await repository("link-category", id);
  await page.reload();
  await search(page, linked);
  await rowOf(page, linked).getByRole("button", { name: "Delete", exact: true }).click();
  const refused = page.waitForResponse(
    (r) => r.url().includes(id) && r.request().method() === "DELETE",
  );
  await dialog(page).getByRole("button", { name: "Delete", exact: true }).click();
  const response = await refused;
  expect(response.ok()).toBe(false);
  expect((await response.json()).error.code).toBe("CATEGORY_HAS_ACTIVE_TICKETS");
  await expect(dialog(page).getByRole("alert")).toBeVisible();
  await page.screenshot({ path: "../../docs/evidence/FE-S1-05-live.png", fullPage: true });
  await dialog(page).getByRole("button", { name: "Cancel", exact: true }).click();
  expect(await listed(page, linked)).toEqual([linked]);

  await login(page, (await state()).userToken);
  expect(
    (
      await page.request.post("/api/v1/categories", {
        headers: { origin: ORIGIN },
        data: { name: "Forbidden Category" },
      })
    ).status(),
  ).toBe(403);
  expect(
    (
      await page.request.delete(`/api/v1/categories/${id}`, {
        headers: { origin: ORIGIN },
      })
    ).status(),
  ).toBe(403);
});
test("a role that can only read categories opens the list without mutation controls (AC-05.01)", async ({
  page,
}) => {
  await login(page, (await state()).userToken);
  await page.goto("/");
  await page.getByRole("link", { name: "Category Management" }).click();
  await expect(page).toHaveURL(/\/categories$/);
  await expect(page.getByRole("heading", { name: "Category Management" })).toBeVisible();
  await expect(rowOf(page, "Project Issue")).toHaveCount(1);
  await expect(page.getByRole("button", { name: "New Category", exact: true })).toHaveCount(0);
  for (const button of await page.getByRole("button", { name: "Update", exact: true }).all())
    await expect(button).toBeDisabled();
  for (const button of await page.getByRole("button", { name: "Delete", exact: true }).all())
    await expect(button).toBeDisabled();
});
