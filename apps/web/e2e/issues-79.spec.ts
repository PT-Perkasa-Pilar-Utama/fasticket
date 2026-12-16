import { ALL_PERMISSIONS } from "@fasticket/shared";
import { expect, test } from "@playwright/test";
import { actor, session } from "./fixtures/fe-16";

const cases = [
  {
    name: "tickets-only",
    permissions: ["ticket.read", "ticket.create", "ticket.update"],
    path: "/",
    groups: ["Tickets"],
  },
  {
    name: "projects-only",
    permissions: ["project.read", "category.read"],
    path: "/projects",
    groups: ["Projects"],
  },
  {
    name: "Admin",
    permissions: ALL_PERMISSIONS,
    path: "/",
    groups: ["Tickets", "Admin Tools", "Projects"],
  },
];

for (const person of cases) {
  for (const width of [1440, 390]) {
    test(`issue #79 ${person.name} has no empty sidebar groups at ${width}px`, async ({ page }) => {
      await page.setViewportSize({ width, height: 939 });
      await session(page, { ...actor(), permissions: person.permissions });
      await page.route("**/api/v1/projects?*", (route) => route.fulfill({ json: { data: [] } }));
      await page.goto(person.path);
      if (width === 390) await page.getByRole("button", { name: "Toggle navigation" }).click();
      await expect(page.locator(".sidebar h2")).toHaveText(person.groups);
      for (const group of await page.locator(".sidebar section").all()) {
        expect(await group.getByRole("link").count()).toBeGreaterThan(0);
      }
      await page.screenshot({
        path: `../../docs/evidence/issues-78-80/sidebar-${person.name}-${width}.png`,
        fullPage: true,
      });
    });
  }
}

test("issue #79 loading session has no group heading flash and direct routes stay guarded", async ({
  page,
}) => {
  let release = () => {};
  const ready = new Promise<void>((resolve) => {
    release = resolve;
  });
  await session(page, { ...actor("User"), permissions: ["ticket.read"] });
  await page.route("**/api/v1/auth/me", async (route) => {
    await ready;
    await route.fulfill({ json: { data: { ...actor("User"), permissions: ["ticket.read"] } } });
  });
  await page.goto("/users", { waitUntil: "domcontentloaded" });
  await expect(page.locator(".sidebar h2")).toHaveCount(0);
  release();
  await expect(page.locator(".sidebar h2")).toHaveText(["Tickets"]);
  await expect(page.getByRole("alert")).toHaveText("Anda tidak memiliki akses.");
  await expect(page.getByRole("heading", { name: "All User" })).toHaveCount(0);
});
