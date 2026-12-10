import { expect, test } from "@playwright/test";

const ORIGIN = "http://127.0.0.1:5174";

test("logout calls the API and returns to login (AC-17.01)", async ({ page }) => {
  await page.route("**/api/v1/auth/me", (route) =>
    route.fulfill({
      status: 200,
      contentType: "application/json",
      body: JSON.stringify({
        data: {
          id: "5c1f0a5e-0000-4000-8000-000000000001",
          username: "admin",
          name: "Admin PPU",
          role: { id: "r1", name: "Admin" },
          division: { id: "d1", name: "HR" },
          permissions: ["ticket.read"],
        },
      }),
    }),
  );
  await page.route("**/api/v1/auth/logout", (route) => route.fulfill({ status: 204 }));
  await page.goto(`${ORIGIN}/`);
  await page.getByRole("button", { name: "Account menu" }).click();
  const request = page.waitForRequest(
    (candidate) => candidate.url().includes("/api/v1/auth/logout") && candidate.method() === "POST",
  );
  await page.getByRole("button", { name: "Logout", exact: true }).click();
  await request;
  await expect(page).toHaveURL(`${ORIGIN}/login`);
});

test("logout failure keeps the session and shows an error (AC-17.01)", async ({ page }) => {
  await page.route("**/api/v1/auth/me", (route) =>
    route.fulfill({
      status: 200,
      contentType: "application/json",
      body: JSON.stringify({
        data: {
          id: "5c1f0a5e-0000-4000-8000-000000000001",
          username: "admin",
          name: "Admin PPU",
          role: { id: "r1", name: "Admin" },
          division: { id: "d1", name: "HR" },
          permissions: ["ticket.read"],
        },
      }),
    }),
  );
  await page.route("**/api/v1/auth/logout", (route) =>
    route.fulfill({
      status: 500,
      contentType: "application/json",
      body: JSON.stringify({ error: { code: "INTERNAL_ERROR", message: "Terjadi kesalahan." } }),
    }),
  );
  await page.goto(`${ORIGIN}/`);
  await page.getByRole("button", { name: "Account menu" }).click();
  await page.getByRole("button", { name: "Logout", exact: true }).click();
  await expect(page.getByRole("alert").filter({ hasText: "Logout gagal." })).toHaveText(
    "Logout gagal. Silakan coba lagi.",
  );
  await expect(page).toHaveURL(`${ORIGIN}/`);
});
