import { expect, test } from "@playwright/test";
import { actor, id, session, ticket } from "./fixtures/fe-22";

test("Fixed confirmation saves only on explicit choice, retains errors and updates status", async ({
  page,
}) => {
  await session(page, actor("Agent"));
  let stored = { ...ticket, status: "In Progress" };
  let writes = 0;
  let failure = true;
  await page.route("**/api/v1/tickets/" + id, (route) => route.fulfill({ json: { data: stored } }));
  await page.route("**/api/v1/tickets/" + id + "/fixed", (route) => {
    writes++;
    if (failure)
      return route.fulfill({
        status: 409,
        json: { error: { code: "CONFLICT", message: "Tiket telah diperbarui." } },
      });
    stored = { ...stored, status: "Fixed" };
    return route.fulfill({ json: { data: stored } });
  });
  await page.goto("/tickets/" + id);
  await page.getByRole("button", { name: "Fixed", exact: true }).click();
  await expect(page.getByRole("dialog")).toBeVisible();
  expect(writes).toBe(0);
  await page.keyboard.press("Escape");
  expect(writes).toBe(0);
  await page.getByRole("button", { name: "Fixed", exact: true }).click();
  await page.getByRole("dialog").screenshot({ path: "../../docs/evidence/FE-S1-22-confirm.png" });
  await page.getByRole("dialog").getByRole("button", { name: "Fixed", exact: true }).click();
  await expect(page.getByRole("alert")).toHaveText("Tiket telah diperbarui.");
  await expect(page.locator(".detail-status")).toHaveText("In Progress");
  failure = false;
  await page.getByRole("dialog").getByRole("button", { name: "Fixed", exact: true }).click();
  await expect(page.locator(".detail-status")).toHaveText("Fixed");
  await expect(page.getByRole("dialog")).toHaveCount(0);
  await expect(page.getByRole("button", { name: "Fixed", exact: true })).toBeDisabled();
  await page.clock.install();
  await page.clock.fastForward(3100);
  await expect(page.locator(".success-toast")).toHaveCount(0);
});
test("destination HoD and Admin can mark Fixed, other division and unassigned Agent cannot", async ({
  page,
}) => {
  await page.route("**/api/v1/tickets/" + id, (route) => route.fulfill({ json: { data: ticket } }));
  for (const [role, division, allowed] of [
    ["Head of Division", "infra", true],
    ["Admin", "hr", true],
    ["Head of Division", "hr", false],
  ] as const) {
    await session(page, actor(role, division));
    await page.goto("/tickets/" + id);
    await expect(page.getByRole("heading", { name: ticket.title })).toBeVisible();
    await expect(page.getByRole("button", { name: "Fixed", exact: true })).toHaveCount(
      allowed ? 1 : 0,
    );
  }
  await session(page, { ...actor("Agent"), id: "unassigned" });
  await page.reload();
  await expect(page.getByRole("heading", { name: ticket.title })).toBeVisible();
  await expect(page.getByRole("button", { name: "Fixed", exact: true })).toHaveCount(0);
});
test("Fixed stays disabled in invalid states", async ({ page }) => {
  await session(page, actor("Agent"));
  for (const status of ["Open", "Acknowledged", "Pending", "Done"]) {
    await page.route("**/api/v1/tickets/" + id, (route) =>
      route.fulfill({ json: { data: { ...ticket, status } } }),
    );
    await page.goto("/tickets/" + id);
    await expect(page.getByRole("button", { name: "Fixed", exact: true })).toBeDisabled();
  }
});
