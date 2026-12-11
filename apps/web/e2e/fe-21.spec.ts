import { expect, type Page, test } from "@playwright/test";
import { actor, id, session, ticket } from "./fixtures/fe-22";

const detail = "**/api/v1/tickets/" + id;
const button = (page: Page, name: string) => page.getByRole("button", { name, exact: true });

async function comments(page: Page) {
  await page.route(detail + "/comments*", (route) =>
    route.fulfill({
      json: { data: [], meta: { page: 1, pageSize: 20, total: 0, totalPages: 1 } },
    }),
  );
}

test("AC-21.01 to AC-21.04 pending with reason, then resume", async ({ page }) => {
  await session(page, actor("Agent"));
  await comments(page);
  let stored: Record<string, unknown> = { ...ticket, status: "In Progress", pending: null };
  const bodies: unknown[] = [];
  let failure = true;
  await page.route(detail, (route) => route.fulfill({ json: { data: stored } }));
  await page.route(detail + "/pending", (route) => {
    bodies.push(route.request().postDataJSON());
    if (failure)
      return route.fulfill({
        status: 409,
        json: { error: { code: "CONFLICT", message: "Tiket telah diperbarui." } },
      });
    stored = {
      ...stored,
      status: "Pending",
      pending: { ...route.request().postDataJSON(), pendingAt: "2026-12-11T01:00:00Z" },
    };
    return route.fulfill({ json: { data: stored } });
  });
  await page.route(detail + "/resume", (route) => {
    stored = { ...stored, status: "In Progress" };
    return route.fulfill({ json: { data: stored } });
  });
  await page.goto("/tickets/" + id);
  await expect(button(page, "Lanjutkan")).toBeDisabled();
  await button(page, "Pending").click();
  const dialog = page.getByRole("dialog");
  await dialog.getByRole("button", { name: "Submit", exact: true }).click();
  await expect(dialog.getByText("Estimasi harus bilangan bulat positif.")).toBeVisible();
  expect(bodies).toEqual([]);

  await dialog.getByLabel("Estimasi", { exact: true }).fill("2");
  await dialog.getByLabel("Satuan", { exact: true }).selectOption("Days");
  await dialog.getByLabel("Alasan", { exact: true }).fill("Menunggu akses");
  await dialog.getByRole("button", { name: "Submit", exact: true }).click();
  await expect(dialog.getByText("Tiket telah diperbarui.")).toBeVisible();
  failure = false;
  await dialog.getByRole("button", { name: "Submit", exact: true }).click();
  await expect(page.getByRole("dialog")).toHaveCount(0);
  expect(bodies.at(-1)).toEqual({ estimate: 2, range: "Days", reason: "Menunggu akses" });
  await expect(page.locator(".detail-status")).toHaveText("Pending");
  await expect(page.locator(".detail-pending")).toContainText("Menunggu akses");
  await expect(button(page, "Pending")).toBeDisabled();
  await expect(button(page, "Fixed")).toBeDisabled();

  await button(page, "Lanjutkan").click();
  await expect(page.locator(".detail-status")).toHaveText("In Progress");
  await expect(page.locator(".detail-pending")).toHaveCount(0);
  await expect(button(page, "Pending")).toBeEnabled();
});

test("AC-21.01 another division and an unassigned Agent get no pending controls", async ({
  page,
}) => {
  await comments(page);
  await page.route(detail, (route) => route.fulfill({ json: { data: ticket } }));
  for (const person of [actor("Head of Division", "hr"), { ...actor("Agent"), id: "other" }]) {
    await session(page, person);
    await page.goto("/tickets/" + id);
    await expect(page.getByRole("heading", { name: ticket.title })).toBeVisible();
    await expect(button(page, "Pending")).toHaveCount(0);
    await expect(button(page, "Lanjutkan")).toHaveCount(0);
  }
});
