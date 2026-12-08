import { expect, test } from "@playwright/test";
import { stubAuthenticatedSession } from "./fixtures/session";
import { stubUsers } from "./fixtures/users";

const user = (number: number) => ({
  id: `10000000-0000-4000-8000-${String(number).padStart(12, "0")}`,
  username: `account${number}`,
  email: `account${number}@example.test`,
  name: `Account ${number}`,
  division: { id: "HR", name: "HR" },
  role: { id: "user", name: "User" },
  isActive: true,
});

test.beforeEach(async ({ page }) => {
  await stubAuthenticatedSession(page);
  await stubUsers(page);
});

test("server pagination reaches users beyond 100 and applies filters across the collection (AC-01.01, F1)", async ({
  page,
}) => {
  const requests: URLSearchParams[] = [];
  await page.route("**/api/v1/users?*", (route) => {
    const query = new URL(route.request().url()).searchParams;
    requests.push(query);
    if (query.get("q"))
      return route.fulfill({
        json: { data: [user(105)], meta: { page: 1, pageSize: 7, total: 1, totalPages: 1 } },
      });
    const page = Number(query.get("page"));
    const first = page === 15 ? 99 : 1;
    return route.fulfill({
      json: {
        data: Array.from({ length: 7 }, (_, i) => user(first + i)),
        meta: { page, pageSize: 7, total: 105, totalPages: 15 },
      },
    });
  });
  await page.goto("/users");
  await expect(page.locator(".pagination > span")).toHaveText("Showing 1-7 of 105 records");
  await expect(page.locator("tbody tr")).toHaveCount(7);
  await expect(
    page
      .getByLabel("Division", { exact: true })
      .getByRole("option", { name: "Business Analyst", exact: true }),
  ).toHaveCount(1);
  await page.getByRole("button", { name: "Page 15", exact: true }).click();
  const last = page.getByRole("row").filter({ hasText: "account105@example.test" });
  await expect(last).toBeVisible();
  await expect(page.locator(".pagination > span")).toHaveText("Showing 99-105 of 105 records");
  await expect(page.getByRole("button", { name: "next", exact: true })).toBeDisabled();
  await page.getByLabel("Search", { exact: true }).fill("account105");
  await page.getByLabel("Division", { exact: true }).selectOption("HR");
  await page.getByLabel("Sort by", { exact: true }).selectOption("name");
  await page.getByLabel("Order", { exact: true }).selectOption("asc");
  await page.getByRole("button", { name: "Apply Filter", exact: true }).click();
  await expect(page.locator(".pagination > span")).toHaveText("Showing 1-1 of 1 records");
  await expect(last).toBeVisible();
  expect(requests.map((query) => query.get("page"))).toEqual(["1", "15", "1"]);
  expect(requests.every((query) => query.get("pageSize") === "7")).toBe(true);
  expect(Object.fromEntries(requests.at(-1) ?? [])).toMatchObject({
    page: "1",
    q: "account105",
    divisionId: "HR",
    sort: "name",
    order: "asc",
  });
});

test("deleting the final user on the last server page returns to the preceding page (AC-01.09, F1)", async ({
  page,
}) => {
  let deleted = false;
  await page.route("**/api/v1/users?*", (route) => {
    const current = Number(new URL(route.request().url()).searchParams.get("page"));
    const rows =
      current === 1 ? Array.from({ length: 7 }, (_, i) => user(i + 1)) : deleted ? [] : [user(8)];
    return route.fulfill({
      json: {
        data: rows,
        meta: { page: current, pageSize: 7, total: deleted ? 7 : 8, totalPages: deleted ? 1 : 2 },
      },
    });
  });
  await page.route("**/api/v1/users/10000000-0000-4000-8000-000000000008", (route) => {
    deleted = true;
    return route.fulfill({ status: 204 });
  });
  await page.goto("/users");
  await page.getByRole("button", { name: "Page 2", exact: true }).click();
  await page
    .getByRole("row")
    .filter({ hasText: "account8@example.test" })
    .getByRole("button", { name: "Delete", exact: true })
    .click();
  await page.getByRole("dialog").getByRole("button", { name: "Delete", exact: true }).click();
  await expect(page.locator(".pagination > span")).toHaveText("Showing 1-7 of 7 records");
  await expect(page.locator("tbody tr")).toHaveCount(7);
  await expect(page.getByRole("button", { name: "Page 1", exact: true })).toHaveAttribute(
    "aria-current",
    "page",
  );
});

test("missing server metadata shows an error instead of an invented total (AC-01.01, F1)", async ({
  page,
}) => {
  await page.route("**/api/v1/users?*", (route) => route.fulfill({ json: { data: [user(1)] } }));
  await page.goto("/users");
  await expect(page.getByRole("alert")).toHaveText("Metadata daftar pengguna tidak tersedia.", {
    timeout: 10000,
  });
  await expect(page.locator(".pagination")).toHaveCount(0);
});
