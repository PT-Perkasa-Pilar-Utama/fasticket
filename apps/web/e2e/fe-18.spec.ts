import { expect, type Page, type Route, test } from "@playwright/test";
import { stubAuthenticatedSession } from "./fixtures/session";

const ADMIN = { id: "actor-admin", name: "Admin PPU", username: "admin" };
const HEAD = { id: "actor-head", name: "Head Infra", username: "head.infra" };

type Options = { empty?: boolean; fail?: boolean };

const HOUR = 3_600_000;
const NEWEST = Date.UTC(2026, 11, 9, 7, 0, 0);

function entry(index: number) {
  const actor = index === 0 ? null : index % 2 === 0 ? ADMIN : HEAD;
  return {
    id: `00000000-0000-4000-8000-${String(index).padStart(12, "0")}`,
    actor,
    action: actor ? "ticket.status_changed" : "auth.login_failed",
    entityType: actor ? "ticket" : "user",
    entityId: null,
    metadata: null,
    ipAddress: "10.0.0.1",
    userAgent: "fixture",
    createdAt: new Date(NEWEST - index * HOUR).toISOString(),
  };
}

const ROWS = Array.from({ length: 23 }, (_, index) => entry(index));

function matching(params: URLSearchParams) {
  const from = params.get("from");
  const to = params.get("to");
  const actorId = params.get("actorId");
  const found = ROWS.filter((row) => {
    const day = row.createdAt.slice(0, 10);
    return (!from || day >= from) && (!to || day <= to) && (!actorId || row.actor?.id === actorId);
  });
  return params.get("order") === "asc" ? found.reverse() : found;
}

function audit(route: Route, options: Options, calls: URLSearchParams[]) {
  const params = new URL(route.request().url()).searchParams;
  calls.push(params);
  if (options.fail) {
    return route.fulfill({
      status: 500,
      json: { error: { code: "INTERNAL_ERROR", message: "Layanan belum tersedia." } },
    });
  }
  const rows = options.empty ? [] : matching(params);
  const page = Number(params.get("page") ?? 1);
  const size = Number(params.get("pageSize") ?? 50);
  const meta = {
    page,
    pageSize: size,
    total: rows.length,
    totalPages: Math.max(1, Math.ceil(rows.length / size)),
  };
  return route.fulfill({ json: { data: rows.slice((page - 1) * size, page * size), meta } });
}

async function stub(page: Page, options: Options = {}) {
  const calls: URLSearchParams[] = [];
  await page.route("**/api/v1/notifications**", (route) => route.fulfill({ json: { data: [] } }));
  await page.route(/\/api\/v1\/users(\?.*)?$/, (route) =>
    route.fulfill({
      json: {
        data: [
          { ...ADMIN, email: "a@example.test", isActive: true },
          { ...HEAD, email: "h@example.test", isActive: true },
        ],
        meta: { page: 1, pageSize: 100, total: 2, totalPages: 1 },
      },
    }),
  );
  await page.route(/\/api\/v1\/audit(\?.*)?$/, (route) => audit(route, options, calls));
  return calls;
}

const rows = (page: Page) => page.locator("tbody tr");
const records = (page: Page, text: string) => page.getByText(text, { exact: true });
const filter = (page: Page) => page.getByRole("button", { name: "Apply Filter", exact: true });
const lastCall = (calls: URLSearchParams[]) => calls[calls.length - 1];

test("AC-18.01 Admin opens Record Activity from the menu and pages through every entry", async ({
  page,
}) => {
  const calls = await stub(page);
  await stubAuthenticatedSession(page);
  await page.goto("/");
  await page.getByRole("link", { name: "Record Activity" }).click();
  await expect(page).toHaveURL(/\/audit$/);
  await expect(page.getByRole("heading", { name: "All Record", exact: true })).toBeVisible();
  await expect(page.getByRole("columnheader")).toHaveText([
    "Activity Type",
    "Username",
    "Date Activity",
    "Time Activity",
    "Actions",
  ]);
  await expect(rows(page)).toHaveCount(7);
  await expect(rows(page).first()).toContainText("Login Failed");
  await expect(rows(page).first()).toContainText("09/12/2026");
  await expect(rows(page).first()).toContainText("14:00:00 (GMT +7)");
  await expect(rows(page).nth(1)).toContainText("Update Ticket Status");
  await expect(rows(page).nth(1)).toContainText("head.infra");
  await expect(records(page, "Showing 1-7 of 23 records")).toBeVisible();

  await page.getByRole("button", { name: "Page 4", exact: true }).click();
  await expect(rows(page)).toHaveCount(2);
  await expect(records(page, "Showing 22-23 of 23 records")).toBeVisible();
  expect(lastCall(calls)?.get("page")).toBe("4");
});

test("AC-18.01 an entry without an actor shows a dash and opens detail modal", async ({ page }) => {
  await stub(page);
  await stubAuthenticatedSession(page);
  await page.goto("/audit");
  await expect(rows(page).first().getByRole("cell").nth(1)).toHaveText("-");
  await rows(page).first().getByRole("button", { name: "View detail Login Failed" }).click();
  await expect(
    page.getByRole("heading", { name: "Record Activity Detail", exact: true }),
  ).toBeVisible();
  await page.getByRole("button", { name: "Close", exact: true }).click();
  await expect(
    page.getByRole("heading", { name: "Record Activity Detail", exact: true }),
  ).toHaveCount(0);
});

test("AC-18.02 filters the audit trail by Date Activity", async ({ page }) => {
  const calls = await stub(page);
  await stubAuthenticatedSession(page);
  await page.goto("/audit");
  await page.getByLabel("Date Activity", { exact: true }).fill("2026-12-08");
  await filter(page).click();
  await expect(records(page, "Showing 1-7 of 15 records")).toBeVisible();
  expect(lastCall(calls)?.get("from")).toBe("2026-12-08");
  expect(lastCall(calls)?.get("to")).toBe("2026-12-08");

  await page.getByLabel("Date Activity", { exact: true }).fill("2026-12-09");
  await filter(page).click();
  await expect(records(page, "Showing 1-7 of 8 records")).toBeVisible();
  expect(lastCall(calls)?.get("from")).toBe("2026-12-09");
  expect(lastCall(calls)?.get("to")).toBe("2026-12-09");
});

test("AC-18.01 Order is applied by the server", async ({ page }) => {
  const calls = await stub(page);
  await stubAuthenticatedSession(page);
  await page.goto("/audit");
  await page.getByLabel("Order", { exact: true }).selectOption("asc");
  await filter(page).click();
  await expect(rows(page).first()).toContainText("08/12/2026");
  expect(lastCall(calls)?.get("order")).toBe("asc");
});

test("AC-18.03 a keyword that is not a username shows no records", async ({ page }) => {
  const calls = await stub(page);
  await stubAuthenticatedSession(page);
  await page.goto("/audit");
  await expect(records(page, "Showing 1-7 of 23 records")).toBeVisible();
  const before = calls.length;
  await page.getByLabel("Search", { exact: true }).fill("Update Ticket Status");
  await filter(page).click();
  await expect(records(page, "Showing 0-0 of 0 records")).toBeVisible();
  await expect(rows(page)).toHaveCount(0);
  expect(calls.length).toBe(before);
});

test("AC-18.03 filters the audit trail by actor username and returns to the first page", async ({
  page,
}) => {
  const calls = await stub(page);
  await stubAuthenticatedSession(page);
  await page.goto("/audit");
  await page.getByRole("button", { name: "Page 2", exact: true }).click();
  await page.getByLabel("Search", { exact: true }).fill("head.infra");
  await filter(page).click();
  await expect(records(page, "Showing 1-7 of 11 records")).toBeVisible();
  expect(lastCall(calls)?.get("actorId")).toBe(HEAD.id);
  expect(lastCall(calls)?.get("page")).toBe("1");
  await expect(page.getByRole("cell", { name: "head.infra", exact: true })).toHaveCount(7);
});

test("AC-18.01 shows the empty state", async ({ page }) => {
  await stub(page, { empty: true });
  await stubAuthenticatedSession(page);
  await page.goto("/audit");
  await expect(page.getByText("Tidak ada data untuk ditampilkan.")).toBeVisible();
});

test("AC-18.01 shows the server error with a retry", async ({ page }) => {
  await stub(page, { fail: true });
  await stubAuthenticatedSession(page);
  await page.goto("/audit");
  await expect(page.getByRole("alert")).toHaveText("Layanan belum tersedia.");
  await expect(page.getByRole("button", { name: "Coba lagi", exact: true })).toBeVisible();
});

for (const role of ["Head of Division", "Agent", "User"] as const) {
  test(`AC-18.01 ${role} cannot open the audit trail`, async ({ page }) => {
    const calls = await stub(page);
    await stubAuthenticatedSession(page, role);
    await page.goto("/audit");
    await expect(page.getByRole("alert")).toHaveText("Anda tidak memiliki akses.");
    await expect(page.getByRole("link", { name: "Record Activity" })).toHaveCount(0);
    expect(calls).toEqual([]);
  });
}
