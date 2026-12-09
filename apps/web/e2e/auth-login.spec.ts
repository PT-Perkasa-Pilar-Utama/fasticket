import { expect, test } from "@playwright/test";

const ORIGIN = "http://127.0.0.1:5174";
const actor = {
  id: "5c1f0a5e-0000-4000-8000-000000000001",
  username: "admin",
  name: "Admin PPU",
  email: "admin@example.com",
  role: { id: "r1", name: "Admin" },
  division: { id: "d1", name: "HR" },
  permissions: ["ticket.read"],
};

test("valid credentials open the dashboard (AC-07.01)", async ({ page }) => {
  let signedIn = false;
  await page.route("**/api/v1/auth/login", (route) => {
    signedIn = true;
    return route.fulfill({
      status: 200,
      contentType: "application/json",
      body: JSON.stringify({ data: { user: actor, permissions: actor.permissions } }),
    });
  });
  await page.route("**/api/v1/auth/me", (route) =>
    signedIn
      ? route.fulfill({
          status: 200,
          contentType: "application/json",
          body: JSON.stringify({ data: actor }),
        })
      : route.fulfill({
          status: 401,
          contentType: "application/json",
          body: JSON.stringify({
            error: { code: "UNAUTHENTICATED", message: "Login diperlukan." },
          }),
        }),
  );
  await page.goto(`${ORIGIN}/login`);
  await page.getByLabel("Username").fill("admin");
  await page.getByLabel("Password", { exact: true }).fill("Admin123!");
  await page.getByRole("button", { name: "Log In" }).click();
  await expect(page).toHaveURL(`${ORIGIN}/`);
  await expect(page.getByRole("button", { name: "Account menu" })).toBeVisible();
});

test("wrong credentials show the generic message (AC-07.03)", async ({ page }) => {
  await page.route("**/api/v1/auth/login", (route) =>
    route.fulfill({
      status: 401,
      contentType: "application/json",
      body: JSON.stringify({
        error: { code: "INVALID_CREDENTIALS", message: "Kredensial salah." },
      }),
    }),
  );
  await page.goto(`${ORIGIN}/login`);
  await page.getByLabel("Username").fill("admin");
  await page.getByLabel("Password", { exact: true }).fill("salah");
  await page.getByRole("button", { name: "Log In" }).click();
  await expect(page.getByRole("alert")).toHaveText(/Incorrect Username or Password/);
  await expect(page).toHaveURL(`${ORIGIN}/login`);
});

test("empty fields are flagged before any request (AC-07.03)", async ({ page }) => {
  let called = false;
  await page.route("**/api/v1/auth/login", (route) => {
    called = true;
    return route.abort();
  });
  await page.goto(`${ORIGIN}/login`);
  await page.getByRole("button", { name: "Log In" }).click();
  await expect(page.getByText("Username is Required")).toBeVisible();
  await expect(page.getByText("Password is Required")).toBeVisible();
  expect(called).toBe(false);
});

test("the password field can be revealed", async ({ page }) => {
  await page.goto(`${ORIGIN}/login`);
  const password = page.getByLabel("Password", { exact: true });
  await expect(password).toHaveAttribute("type", "password");
  await page.getByRole("button", { name: "Show password" }).click();
  await expect(password).toHaveAttribute("type", "text");
});
