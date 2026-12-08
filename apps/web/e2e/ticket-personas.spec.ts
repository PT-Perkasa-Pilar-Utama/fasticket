import { expect, test } from "@playwright/test";

test("only User, Agent and Head of Division create tickets across demo account changes (AC-08.01-04)", async ({
  page,
}) => {
  await page.goto("/tickets");
  await expect(page.getByRole("heading", { name: "All Ticket", exact: true })).toBeVisible();
  await expect(page.getByRole("button", { name: "New Ticket", exact: true })).toHaveCount(0);
  const status = await page.evaluate(async () => {
    const path = "/src/lib/demo.ts";
    const { demoFetch } = await import(path);
    return (await demoFetch("/api/v1/tickets", { method: "POST", body: new FormData() })).status;
  });
  expect(status).toBe(403);
  for (const role of ["User", "Agent", "Head of Division"]) {
    await page.getByRole("button", { name: "Ganti akun demo", exact: true }).click();
    await page
      .getByRole("region", { name: "Akun demo", exact: true })
      .getByRole("button", { name: role, exact: true })
      .click();
    await expect(page.locator(".profile small")).toHaveText(role);
    await expect(page.getByRole("link", { name: "Users", exact: true })).toHaveCount(0);
    await page.getByRole("link", { name: "All Tickets", exact: true }).click();
    await page.getByRole("button", { name: "New Ticket", exact: true }).click();
    await page.getByLabel("Ticket name", { exact: true }).fill(`Ticket ${role}`);
    await page.getByLabel("Description", { exact: true }).fill("Demo account review");
    await page
      .getByRole("dialog")
      .getByLabel("Category", { exact: true })
      .selectOption({ label: "Project Issue" });
    await page
      .getByLabel("Destination Division", { exact: true })
      .selectOption({ label: "Infrastructure" });
    await page.getByRole("button", { name: "Create", exact: true }).click();
    await expect(page.getByRole("heading", { name: "Ticket created", exact: true })).toBeVisible();
    await page.getByRole("dialog").getByRole("button", { name: "Cancel", exact: true }).click();
  }
  await page.getByRole("button", { name: "Ganti akun demo", exact: true }).click();
  await page
    .getByRole("region", { name: "Akun demo", exact: true })
    .getByRole("button", { name: "Admin", exact: true })
    .click();
  await page.getByRole("link", { name: "All Tickets", exact: true }).click();
  for (const role of ["User", "Agent", "Head of Division"])
    await expect(page.getByRole("row").filter({ hasText: `Ticket ${role}` })).toBeVisible();
  await expect(page.getByRole("button", { name: "New Ticket", exact: true })).toHaveCount(0);
});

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
  await page.route("**/api/v1/categories?*", (route) => route.fulfill({ json: { data: [] } }));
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
