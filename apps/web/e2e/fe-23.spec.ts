import { expect, test } from "@playwright/test";
import { actor, id, session, ticket } from "./fixtures/fe-23";

test("Done confirmation saves only on explicit choice, retains errors and updates status", async ({
  page,
}) => {
  await session(page, actor("User"));
  let stored = { ...ticket, status: "Fixed" };
  let writes = 0;
  let failure = true;
  await page.route("**/api/v1/tickets/" + id, (route) => route.fulfill({ json: { data: stored } }));
  await page.route("**/api/v1/tickets/" + id + "/confirm", (route) => {
    writes++;
    if (failure)
      return route.fulfill({
        status: 409,
        json: { error: { code: "CONFLICT", message: "Tiket telah diperbarui." } },
      });
    stored = {
      ...stored,
      status: route.request().postDataJSON().completed ? "Done" : "In Progress",
    };
    return route.fulfill({ json: { data: stored } });
  });
  await page.goto("/tickets/" + id);
  await page.getByRole("button", { name: "Done", exact: true }).click();
  await expect(page.getByRole("dialog")).toBeVisible();
  expect(writes).toBe(0);
  await page.keyboard.press("Escape");
  expect(writes).toBe(0);
  await page.getByRole("button", { name: "Done", exact: true }).click();
  await page.getByRole("dialog").screenshot({ path: "../../docs/evidence/FE-S1-23-confirm.png" });
  await page.getByRole("dialog").getByRole("button", { name: "Yes", exact: true }).click();
  await expect(page.getByRole("alert")).toHaveText("Tiket telah diperbarui.");
  await expect(page.locator(".detail-status")).toHaveText("Fixed");
  failure = false;
  await page.getByRole("dialog").getByRole("button", { name: "Yes", exact: true }).click();
  await expect(page.locator(".detail-status")).toHaveText("Done");
  await expect(page.getByRole("dialog")).toHaveCount(0);
  await expect(page.getByRole("button", { name: "Done", exact: true })).toBeDisabled();
  await page.clock.install();
  await page.clock.fastForward(3100);
  await expect(page.locator(".success-toast")).toHaveCount(0);
});
test("No reopens ticket; noncreator never sees Done", async ({ page }) => {
  await session(page, actor("User"));
  let stored = { ...ticket, status: "Fixed" };
  await page.route("**/api/v1/tickets/" + id, (route) => route.fulfill({ json: { data: stored } }));
  await page.route("**/api/v1/tickets/" + id + "/confirm", (route) => {
    expect(route.request().postDataJSON()).toEqual({ completed: false });
    stored = { ...stored, status: "In Progress" };
    return route.fulfill({ json: { data: stored } });
  });
  await page.goto("/tickets/" + id);
  await page.getByRole("button", { name: "Done", exact: true }).click();
  await page.getByRole("dialog").getByRole("button", { name: "No", exact: true }).click();
  await expect(page.locator(".detail-status")).toHaveText("In Progress");
  await session(page, actor("Agent"));
  await page.reload();
  await expect(page.getByRole("heading", { name: ticket.title })).toBeVisible();
  await expect(page.getByRole("button", { name: "Done", exact: true })).toHaveCount(0);
});
test("Done stays disabled in invalid states", async ({ page }) => {
  await session(page, actor("User"));
  for (const status of ["Open", "Acknowledged", "Pending", "Done"]) {
    await page.route("**/api/v1/tickets/" + id, (route) =>
      route.fulfill({ json: { data: { ...ticket, status } } }),
    );
    await page.goto("/tickets/" + id);
    await expect(page.getByRole("button", { name: "Done", exact: true })).toBeDisabled();
  }
});
