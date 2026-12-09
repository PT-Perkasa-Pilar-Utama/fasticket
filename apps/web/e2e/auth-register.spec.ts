import { expect, test } from "@playwright/test";

const ORIGIN = "http://127.0.0.1:5174";
const DIVISION_ID = "3f2b8c1e-5a4d-4e6f-9b7a-1c2d3e4f5a6b";

test.beforeEach(async ({ page }) => {
  await page.route("**/api/v1/auth/divisions", (route) =>
    route.fulfill({
      status: 200,
      contentType: "application/json",
      body: JSON.stringify({ data: [{ id: DIVISION_ID, name: "HR" }] }),
    }),
  );
});

async function fillForm(page: import("@playwright/test").Page, username: string) {
  await page.goto(`${ORIGIN}/register`);
  await page.getByLabel("Name*", { exact: true }).fill("Budi Budiman");
  await page.getByLabel("Username*", { exact: true }).fill(username);
  await page.getByLabel("Email*", { exact: true }).fill("budi@example.com");
  await page.getByLabel("Password*", { exact: true }).fill("Password123!");
  await page.getByLabel("Confirm Password*", { exact: true }).fill("Password123!");
  await page.getByLabel("Division*", { exact: true }).selectOption(DIVISION_ID);
}

test("empty form lists every required field (AC-06.04)", async ({ page }) => {
  await page.goto(`${ORIGIN}/register`);
  await page.getByRole("button", { name: "Register" }).click();
  await expect(page.getByRole("alert")).toHaveCount(6);
});

test("registration redirects to login (AC-06.02)", async ({ page }) => {
  let body: Record<string, unknown> = {};
  await page.route("**/api/v1/auth/register", (route) => {
    body = route.request().postDataJSON();
    return route.fulfill({
      status: 201,
      contentType: "application/json",
      body: JSON.stringify({ data: { id: "u1", username: "budi" } }),
    });
  });
  await fillForm(page, "budi");
  await page.getByRole("button", { name: "Register" }).click();
  await expect(page).toHaveURL(`${ORIGIN}/login`);
  expect(body).toEqual({
    name: "Budi Budiman",
    username: "budi",
    email: "budi@example.com",
    password: "Password123!",
    divisionId: DIVISION_ID,
  });
});

test("duplicate username is shown on its field (AC-06.05)", async ({ page }) => {
  await page.route("**/api/v1/auth/register", (route) =>
    route.fulfill({
      status: 409,
      contentType: "application/json",
      body: JSON.stringify({
        error: {
          code: "DUPLICATE_USERNAME",
          message: "Username already existed. Please Input Different Username",
        },
      }),
    }),
  );
  await fillForm(page, "budi");
  await page.getByRole("button", { name: "Register" }).click();
  await expect(
    page.getByText("Username already existed. Please Input Different Username"),
  ).toBeVisible();
  await expect(page).toHaveURL(`${ORIGIN}/register`);
});

test("anonymous registrants load division options from the auth endpoint (AC-06.01)", async ({
  page,
}) => {
  const request = page.waitForRequest((candidate) =>
    candidate.url().endsWith("/api/v1/auth/divisions"),
  );
  await page.goto(`${ORIGIN}/register`);
  await request;
  await expect(page.getByLabel("Division*", { exact: true }).locator("option")).toHaveText([
    "Select division",
    "HR",
  ]);
});
