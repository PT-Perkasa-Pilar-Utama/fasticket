import { expect, test } from "@playwright/test";
import { stubAuthenticatedSession } from "./fixtures/session";
import { stubTickets } from "./fixtures/tickets";

for (const role of ["User", "Agent", "Head of Division"] as const) {
  test(`${role} can create tickets (AC-08.01-04)`, async ({ page }) => {
    await stubAuthenticatedSession(page, role);
    await stubTickets(page);
    await page.goto("/tickets");
    await page.getByRole("button", { name: "New Ticket", exact: true }).click();
    await page.getByLabel("Ticket name", { exact: true }).fill(`Ticket·${role}`);
    await page.getByLabel("Description", { exact: true }).fill("HTTP acceptance review");
    await page
      .getByRole("dialog")
      .getByLabel("Category", { exact: true })
      .selectOption({ label: "Project Issue" });
    await page
      .getByLabel("Destination Division", { exact: true })
      .selectOption({ label: "Infrastructure" });
    await page.getByRole("button", { name: "Create", exact: true }).click();
    await expect(page.getByRole("heading", { name: "Ticket created", exact: true })).toBeVisible();
  });
}

test("Admin cannot create through the normal client even with ticket.create permission (AC-08.01)", async ({
  page,
}) => {
  await page.route("**/api/v1/auth/me", (route) =>
    route.fulfill({
      json: {
        data: {
          id: "admin",
          username: "admin",
          name: "Admin",
          role: { id: "admin", name: "Admin" },
          division: { id: "it", name: "IT" },
          permissions: ["ticket.read", "ticket.create"],
        },
      },
    }),
  );
  let posted = false;
  await page.route("**/api/v1/tickets?*", (route) => route.fulfill({ json: { data: [] } }));
  await page.route("**/api/v1/ticket-options/categories?*", (route) =>
    route.fulfill({ json: { data: [] } }),
  );
  await page.route("**/api/v1/tickets", (route) => {
    posted = true;
    return route.fulfill({ status: 500 });
  });
  await page.goto("http://127.0.0.1:5174/tickets");
  await expect(page.getByRole("heading", { name: "All Ticket", exact: true })).toBeVisible();
  await expect(page.getByRole("button", { name: "New Ticket", exact: true })).toHaveCount(0);
  const message = await page.evaluate(async () => {
    const path = "/src/features/ticket-create/api.ts";
    const { createTicket } = await import(path);
    try {
      await createTicket(
        {
          title: "Blocked",
          description: "Blocked",
          categoryId: "cat",
          destinationDivisionId: "it",
        },
        [],
      );
    } catch (error) {
      return error instanceof Error ? error.message : "Unknown error";
    }
    return "Unexpected success";
  });
  expect(message).toBe("Anda tidak memiliki akses untuk menambahkan tiket.");
  expect(posted).toBe(false);
});
