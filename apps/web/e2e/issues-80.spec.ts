import { expect, test } from "@playwright/test";
import { fillTicket, submitTicket, ticketOnly } from "./fixtures/ticket-options";

test("issue #80 tickets-only roles use reference options without management access (AC-08.01, AC-08.04)", async ({
  page,
}) => {
  const management = await ticketOnly(page);
  await page.goto("/tickets");
  await fillTicket(page);
  await page.getByRole("dialog").getByLabel("Project", { exact: true }).selectOption("PRJ-001");
  const body = await submitTicket(page);
  expect(body.get("projectId")).toBe("PRJ-001");
  expect(body.get("categoryId")).toBe("Project Issue");
  expect(body.get("destinationDivisionId")).toBe("it");
  expect(management).toEqual([]);
  await expect(page.locator(".sidebar h2")).toHaveText(["Tickets"]);
});

for (const status of [403, 503]) {
  test(`issue #80 project failure ${status} permits creation without project (AC-08.04)`, async ({
    page,
  }) => {
    const management = await ticketOnly(page);
    await page.route("**/api/v1/ticket-options/projects?*", (route) =>
      route.fulfill({
        status,
        json: {
          error: {
            code: status === 403 ? "FORBIDDEN" : "SERVICE_UNAVAILABLE",
            message: "API options error",
          },
        },
      }),
    );
    await page.goto("/tickets");
    await fillTicket(page);
    const dialog = page.getByRole("dialog");
    await expect(dialog.getByRole("alert")).toHaveText(
      status === 403
        ? "Akses daftar project tiket ditolak."
        : "Daftar project tiket gagal dimuat. Silakan coba lagi.",
    );
    await expect(
      dialog.getByText("Tiket dapat dibuat tanpa project.", { exact: true }),
    ).toBeVisible();
    await expect(dialog.getByLabel("Project", { exact: true })).toBeDisabled();
    await expect(dialog.getByRole("button", { name: "Create", exact: true })).toBeEnabled();
    await page.screenshot({
      path: `../../docs/evidence/issues-78-80/project-failure-${status}.png`,
      fullPage: true,
    });
    expect((await submitTicket(page)).has("projectId")).toBe(false);
    expect(management).toEqual([]);
  });
}

test("issue #80 slow optional projects do not block submit (AC-08.04)", async ({ page }) => {
  await ticketOnly(page);
  let release = () => {};
  const ready = new Promise<void>((resolve) => {
    release = resolve;
  });
  await page.route("**/api/v1/ticket-options/projects?*", async (route) => {
    await ready;
    await route.fulfill({ json: { data: [] } });
  });
  try {
    await page.goto("/tickets");
    await fillTicket(page);
    await expect(
      page.getByRole("dialog").getByText("Memuat project...", { exact: true }),
    ).toBeVisible();
    expect((await submitTicket(page)).has("projectId")).toBe(false);
  } finally {
    release();
  }
});

test("issue #80 required option denial blocks submit and recovers with retry (AC-08.07)", async ({
  page,
}) => {
  await ticketOnly(page);
  let denied = true;
  await page.route("**/api/v1/ticket-options/divisions?*", (route) =>
    denied
      ? route.fulfill({
          status: 403,
          json: { error: { code: "FORBIDDEN", message: "API denied" } },
        })
      : route.fulfill({ json: { data: [{ id: "it", name: "Infrastructure" }] } }),
  );
  await page.goto("/tickets");
  await page.getByRole("button", { name: "New Ticket", exact: true }).click();
  const dialog = page.getByRole("dialog");
  await expect(dialog.getByRole("alert")).toHaveText("Akses daftar divisi tujuan tiket ditolak.");
  await expect(dialog.getByRole("button", { name: "Create", exact: true })).toBeDisabled();
  denied = false;
  await dialog.getByRole("button", { name: "Coba lagi", exact: true }).click();
  await expect(
    dialog.getByLabel("Destination Division", { exact: true }).locator("option"),
  ).toHaveText(["Select Division", "Infrastructure"]);
  await expect(dialog.getByRole("alert")).toHaveCount(0);
  await expect(dialog.getByRole("button", { name: "Create", exact: true })).toBeEnabled();
});

test("issue #80 read-only ticket role loads every category option page and applies filter (AC-10.01)", async ({
  page,
}) => {
  const management = await ticketOnly(page, ["ticket.read"]);
  await page.route("**/api/v1/ticket-options/categories?*", (route) => {
    const current = Number(new URL(route.request().url()).searchParams.get("page"));
    return route.fulfill({
      json: {
        data: current === 1 ? [{ id: "first", name: "First" }] : [{ id: "last", name: "Last" }],
        meta: { page: current, pageSize: 100, total: 101, totalPages: 2 },
      },
    });
  });
  await page.goto("/tickets");
  const category = page.getByLabel("Category", { exact: true });
  await expect(category.locator("option")).toHaveText(["All Category", "First", "Last"]);
  await category.selectOption("last");
  const request = page.waitForRequest(
    (r) => new URL(r.url()).searchParams.get("categoryId") === "last",
  );
  await page.getByRole("button", { name: "Apply Filter", exact: true }).click();
  expect(new URL((await request).url()).pathname).toBe("/api/v1/tickets");
  await expect(page.getByRole("button", { name: "New Ticket", exact: true })).toHaveCount(0);
  await expect(page.getByRole("alert")).toHaveCount(0);
  expect(management).toEqual([]);
});
