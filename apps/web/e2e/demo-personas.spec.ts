import { expect, test } from "@playwright/test";

test("demo accounts switch effective persona and persist through refresh (FE-S1-00)", async ({
  page,
}) => {
  await page.goto("/");
  for (const role of ["Head of Division", "User", "Agent", "Admin"]) {
    await page.getByRole("button", { name: "Ganti akun demo", exact: true }).click();
    await page
      .getByRole("region", { name: "Akun demo", exact: true })
      .getByRole("button", { name: role, exact: true })
      .click();
    await expect(page.locator(".profile small")).toHaveText(role);
    await expect(page.getByRole("heading", { name: "Fasticket", exact: true })).toBeVisible();
    await page.reload();
    await expect(page.locator(".profile small")).toHaveText(role);
  }
});

test("normal mode does not offer demo account switching (FE-S1-00)", async ({ page }) => {
  await page.route("**/api/v1/auth/me", (route) =>
    route.fulfill({
      json: {
        data: {
          id: "real-user",
          name: "Real User",
          username: "real",
          role: { id: "user", name: "User" },
          division: { id: "it", name: "IT" },
          permissions: ["ticket.read"],
        },
      },
    }),
  );
  await page.goto("http://127.0.0.1:5174/");
  await page.getByRole("button", { name: "Account menu" }).click();
  await expect(page.getByRole("button", { name: "Ganti akun demo", exact: true })).toHaveCount(0);
  await expect(page.getByRole("region", { name: "Akun demo", exact: true })).toHaveCount(0);
});
