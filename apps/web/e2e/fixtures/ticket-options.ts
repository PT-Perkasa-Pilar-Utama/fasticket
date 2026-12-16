import { expect, type Page } from "@playwright/test";
import { actor, session } from "./fe-16";
import { stubTickets } from "./tickets";

export async function ticketOnly(
  page: Page,
  permissions = ["ticket.read", "ticket.create", "ticket.update"],
) {
  await session(page, { ...actor("User"), permissions });
  await stubTickets(page);
  const management: string[] = [];
  for (const kind of ["divisions", "categories", "projects"]) {
    await page.route(`**/api/v1/${kind}?*`, (route) => {
      management.push(kind);
      return route.fulfill({
        status: 403,
        json: { error: { code: "FORBIDDEN", message: "Management access denied" } },
      });
    });
  }
  return management;
}

export async function fillTicket(page: Page) {
  await page.getByRole("button", { name: "New Ticket", exact: true }).click();
  const dialog = page.getByRole("dialog");
  await dialog.getByLabel("Ticket name", { exact: true }).fill("Ticket-only role request");
  await dialog.getByLabel("Description", { exact: true }).fill("Option access regression");
  await dialog.getByLabel("Category", { exact: true }).selectOption({ label: "Project Issue" });
  await dialog.getByLabel("Destination Division", { exact: true }).selectOption("it");
}

export async function submitTicket(page: Page) {
  const response = page.waitForResponse(
    (r) => r.request().method() === "POST" && new URL(r.url()).pathname === "/api/v1/tickets",
  );
  await page.getByRole("dialog").getByRole("button", { name: "Create", exact: true }).click();
  const result = await response;
  expect(result.status()).toBe(201);
  await expect(page.getByRole("heading", { name: "Ticket created", exact: true })).toBeVisible();
  const body = result.request().postDataBuffer();
  if (!body) throw new Error("Missing multipart request");
  return new Response(new Uint8Array(body), {
    headers: { "content-type": result.request().headers()["content-type"] ?? "" },
  }).formData();
}
