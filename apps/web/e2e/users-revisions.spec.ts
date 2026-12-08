import { expect, test } from "@playwright/test";
import { stubAuthenticatedSession } from "./fixtures/session";
import { userCollection } from "./fixtures/user-collection";
import { stubUsers } from "./fixtures/users";

test("Edit User preserves division while options load and submits the existing ID (AC-01.05-07)", async ({
  page,
}) => {
  const user = {
    id: "USR-009",
    username: "jane",
    name: "Jane Doe",
    email: "jane@example.com",
    division: { id: "division-infra", name: "Infrastructure" },
    role: { id: "role-user", name: "User" },
    isActive: true,
  };
  let releaseOptions: () => void = () => {};
  const optionsReady = new Promise<void>((resolve) => {
    releaseOptions = resolve;
  });
  let submitted: Record<string, unknown> | undefined;
  await page.route("**/api/v1/auth/me", (route) =>
    route.fulfill({
      json: {
        data: {
          ...user,
          id: "admin",
          role: { id: "admin", name: "Admin" },
          permissions: ["ticket.read", "user.read", "user.update"],
        },
      },
    }),
  );
  await page.route("**/api/v1/users?*", (route) => userCollection(route, [user]));
  await page.route("**/api/v1/divisions?*", async (route) => {
    await optionsReady;
    await route.fulfill({ json: { data: [{ id: "division-hr", name: "HR" }, user.division] } });
  });
  await page.route("**/api/v1/roles?*", async (route) => {
    await optionsReady;
    await route.fulfill({ json: { data: [{ id: "role-admin", name: "Admin" }, user.role] } });
  });
  await page.route("**/api/v1/users/USR-009", (route) => {
    submitted = route.request().postDataJSON();
    return route.fulfill({ json: { data: user } });
  });
  await page.goto("http://127.0.0.1:5174/users");
  await page
    .getByRole("row")
    .filter({ hasText: "jane@example.com" })
    .getByRole("button", { name: "Update", exact: true })
    .click();
  const division = page.getByRole("dialog").getByLabel("Division", { exact: true });
  await expect(division).toHaveValue("division-infra");
  await expect(division.locator("option:checked")).toHaveText("Infrastructure");
  releaseOptions();
  await expect(division.getByRole("option", { name: "HR", exact: true })).toHaveCount(1);
  await expect(division).toHaveValue("division-infra");
  await expect(page.getByLabel("Role", { exact: true })).toHaveValue("role-user");
  await page.getByRole("dialog").getByRole("button", { name: "Update", exact: true }).click();
  await expect(page.getByRole("status")).toHaveText("User was Updated");
  expect(submitted?.divisionId).toBe("division-infra");
});

test("success notification lasts three seconds and supports manual close (AC-01.07, AC-01.09)", async ({
  page,
}) => {
  await stubAuthenticatedSession(page);
  await stubUsers(page);
  await page.clock.install({ time: new Date("2026-12-08T05:00:00Z") });
  await page.clock.pauseAt(new Date("2026-12-08T05:00:01Z"));
  await page.goto("/users");
  const row = page.getByRole("row").filter({ hasText: "xyz123@example.com" });
  async function update() {
    await row.getByRole("button", { name: "Update", exact: true }).click();
    await page.getByRole("dialog").getByRole("button", { name: "Update", exact: true }).click();
    await expect(page.getByRole("status")).toHaveText("User was Updated");
  }
  await update();
  await page.clock.runFor(2999);
  await expect(page.getByRole("status")).toBeVisible();
  await page.clock.runFor(1);
  await expect(page.getByRole("status")).toHaveCount(0);
  await update();
  await page.getByRole("button", { name: "Close notification", exact: true }).click();
  await expect(page.getByRole("status")).toHaveCount(0);
  await update();
  await page.clock.runFor(3000);
  await expect(page.getByRole("status")).toHaveCount(0);
});
