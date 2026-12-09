import { expect, type Page, test } from "@playwright/test";

const normalApp = "http://127.0.0.1:5174";
const actor = (permissions: string[], role = "Admin") => ({
  id: "review-admin",
  username: "review-admin",
  name: "Private Review User",
  role: { id: "review-role", name: role },
  division: { id: "it", name: "IT" },
  permissions,
});

async function stubSession(page: Page, permissions: string[] = ["ticket.read"], role = "Admin") {
  await page.route("**/api/v1/dashboard", (route) =>
    route.fulfill({
      json: { data: { total: 0, byStatus: {}, byDivision: [], recentTickets: [] } },
    }),
  );
  let authenticated = true;
  let checks = 0;
  await page.route("**/api/v1/auth/me", (route) => {
    checks++;
    return route.fulfill({
      status: authenticated ? 200 : 401,
      contentType: "application/json",
      body: JSON.stringify(
        authenticated
          ? { data: actor(permissions, role) }
          : { error: { code: "UNAUTHENTICATED", message: "Login diperlukan." } },
      ),
    });
  });
  return {
    revoke: () => {
      authenticated = false;
    },
    checks: () => checks,
  };
}

test("browser Back after logout rechecks earlier protected pages (AC-17.01)", async ({ page }) => {
  const session = await stubSession(page);
  await page.route("**/api/v1/auth/logout", (route) => {
    session.revoke();
    return route.fulfill({ status: 204 });
  });
  await page.goto(normalApp);
  await expect(
    page.getByRole("heading", { name: "Welcome, Private Review User", exact: true }),
  ).toBeVisible();
  await page.goto(`${normalApp}/?visit=2`);
  await expect(page.locator(".profile")).toContainText("Private Review User");
  await page.getByRole("button", { name: "Account menu" }).click();
  await page.getByRole("button", { name: "Logout", exact: true }).click();
  await expect(page).toHaveURL(`${normalApp}/login`);
  await page.goBack();
  await expect(page).toHaveURL(`${normalApp}/login`);
  await expect(
    page.getByRole("heading", { name: "Welcome, Private Review User", exact: true }),
  ).toHaveCount(0);
  await expect(page.getByText("Private Review User", { exact: true })).toHaveCount(0);
  expect(session.checks()).toBeGreaterThanOrEqual(3);
});

test("restoring a cached document hides private UI until a fresh session check (AC-07.04, AC-17.01)", async ({
  page,
}) => {
  const session = await stubSession(page);
  await page.goto(normalApp);
  await expect(page.locator(".profile")).toContainText("Private Review User");
  session.revoke();
  await page.evaluate(() =>
    window.dispatchEvent(new PageTransitionEvent("pagehide", { persisted: true })),
  );
  await expect(page.locator(".profile")).toHaveCount(0);
  await expect(
    page.getByRole("heading", { name: "Welcome, Private Review User", exact: true }),
  ).toHaveCount(0);
  await page.evaluate(() =>
    window.dispatchEvent(new PageTransitionEvent("pageshow", { persisted: true })),
  );
  await expect(page).toHaveURL(`${normalApp}/login`);
  expect(session.checks()).toBeGreaterThanOrEqual(2);
});

test("failed logout preserves the active session and shows an error (AC-17.01)", async ({
  page,
}) => {
  await stubSession(page);
  await page.route("**/api/v1/auth/logout", (route) =>
    route.fulfill({
      status: 500,
      contentType: "application/json",
      body: JSON.stringify({ error: { code: "INTERNAL_ERROR", message: "Unavailable" } }),
    }),
  );
  await page.goto(normalApp);
  await page.getByRole("button", { name: "Account menu" }).click();
  await page.getByRole("button", { name: "Logout", exact: true }).click();
  await expect(page.getByRole("alert")).toHaveText("Logout gagal. Silakan coba lagi.");
  await expect(
    page.getByRole("heading", { name: "Welcome, Private Review User", exact: true }),
  ).toBeVisible();
});

test("direct routes deny Admin without the effective navigation permission (AC-07.04)", async ({
  page,
}) => {
  await stubSession(page, []);
  await page.goto(normalApp);
  await expect(page.getByRole("alert")).toHaveText("Anda tidak memiliki akses.");
  await expect(
    page.getByRole("heading", { name: "Welcome, Private Review User", exact: true }),
  ).toHaveCount(0);
  await expect(page.getByRole("link", { name: "Dashboard", exact: true })).toHaveCount(0);
});

test("direct routes allow a non-Admin with the effective navigation permission (AC-07.04)", async ({
  page,
}) => {
  await stubSession(page, ["ticket.read"], "User");
  await page.goto(normalApp);
  await expect(
    page.getByRole("heading", { name: "Welcome, Private Review User", exact: true }),
  ).toBeVisible();
  await expect(page.getByRole("link", { name: "Dashboard", exact: true })).toBeVisible();
});

test("legacy ticket entry resolves to a registered protected route (FE-S1-00)", async ({
  page,
}) => {
  await stubSession(page);
  await page.goto("/");
  await expect(
    page.getByRole("heading", { name: "Welcome, Private Review User", exact: true }),
  ).toBeVisible();
  const hasTickets = await page.getByRole("link", { name: "All Tickets", exact: true }).count();
  await page.goto("/tickets/new");
  await expect(page).toHaveURL(hasTickets ? /\/tickets$/ : /\/$/);
  await expect(
    page.getByRole("heading", {
      name: hasTickets ? "All Ticket" : "Welcome, Private Review User",
      exact: true,
    }),
  ).toBeVisible();
});
