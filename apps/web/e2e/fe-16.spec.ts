import { expect, test } from "@playwright/test";
import { actor, session, ticket } from "./fixtures/fe-16";

for (const role of ["Admin", "User", "Agent", "Head of Division"]) {
  test(
    role + " monitors exact ticket code and closes modal (AC-16.01-05)",
    async ({ page }, testInfo) => {
      await session(page, actor(role));
      let calls = 0;
      await page.route("**/api/v1/tickets/by-code/*", (route) => {
        calls++;
        return route.fulfill({
          json: {
            data: {
              code: ticket.code,
              title: ticket.title,
              status: calls === 1 ? "Pending" : "Fixed",
              category: ticket.category,
              fromDivision: { id: "hr", name: "HR" },
              toDivision: ticket.destinationDivision,
              lastUpdatedAt: ticket.updatedAt,
            },
          },
        });
      });
      await page.goto("/");
      await expect(page.getByLabel("Search Tickets", { exact: true })).toHaveCount(0);
      await expect(page.getByRole("button", { name: "Search ticket", exact: true })).toHaveCount(1);
      await page.getByRole("button", { name: "Search ticket", exact: true }).click();
      await expect(page.getByRole("heading", { name: "Check Ticket Status" })).toBeVisible();
      await page.getByLabel("Ticket ID", { exact: true }).fill(ticket.code.toLowerCase());
      await page.getByRole("button", { name: "Check", exact: true }).click();
      await expect(page.getByText(ticket.title, { exact: true })).toBeVisible();
      await expect(page.locator(".monitor-information .detail-status")).toHaveText("Pending");
      await page.getByRole("button", { name: "Check", exact: true }).click();
      await expect(page.locator(".monitor-information .detail-status")).toHaveText("Fixed");
      await page.getByRole("dialog").screenshot({ path: testInfo.outputPath("monitor.png") });
      await page.keyboard.press("Escape");
      await expect(page.getByRole("dialog")).toHaveCount(0);
      await page.getByRole("button", { name: "Search ticket", exact: true }).click();
      await expect(page.getByLabel("Ticket ID", { exact: true })).toHaveValue("");
      await expect(page.locator(".monitor-information")).toHaveCount(0);
    },
  );
}
test("missing and outside-scope ticket share safe error; invalid input sends no request (AC-16.02-05)", async ({
  page,
}) => {
  await session(page, actor("User"));
  let calls = 0;
  await page.route("**/api/v1/tickets/by-code/*", (route) => {
    calls++;
    return route.fulfill({
      status: 404,
      json: {
        error: {
          code: "NOT_FOUND",
          message: "Tiket tidak ditemukan atau Anda tidak memiliki akses",
        },
      },
    });
  });
  await page.goto("/");
  await page.getByRole("button", { name: "Search ticket", exact: true }).click();
  await page.getByRole("button", { name: "Check", exact: true }).click();
  await expect(page.getByRole("alert")).toHaveText("Format kode tiket tidak valid.");
  expect(calls).toBe(0);
  for (const code of ["TKT-20261210-9999", ticket.code]) {
    await page.getByLabel("Ticket ID", { exact: true }).fill(code);
    await page.getByRole("button", { name: "Check", exact: true }).click();
    await expect(page.getByRole("alert")).toHaveText(
      "Tiket tidak ditemukan atau Anda tidak memiliki akses",
    );
    await expect(page.locator(".monitor-information")).toHaveCount(0);
  }
  await page.setViewportSize({ width: 390, height: 844 });
  expect(await page.evaluate(() => document.documentElement.scrollWidth)).toBeLessThanOrEqual(390);
});
