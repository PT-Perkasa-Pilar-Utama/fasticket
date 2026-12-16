import { TICKET_STATUSES } from "@fasticket/shared";
import { expect, type Page, test } from "@playwright/test";
import { stubAuthenticatedSession } from "./fixtures/session";
import { stubTickets } from "./fixtures/tickets";

const rows = (page: Page) => page.locator(".ticket-table tbody tr");
const viewButtons = (page: Page) => page.getByRole("button", { name: /^View / });

async function open(page: Page, role: "Admin" | "User" | "Agent" | "Head of Division") {
  await stubAuthenticatedSession(page, role);
  await stubTickets(page);
  await page.goto("/tickets");
  await expect(rows(page).first()).toBeVisible();
}
async function apply(page: Page, match: string) {
  const response = page.waitForResponse(
    (r) => r.url().includes("/api/v1/tickets?") && r.url().includes(match),
  );
  await page.getByRole("button", { name: "Apply Filter", exact: true }).click();
  await response;
}

test("AC-09.01: halaman All Tickets menampilkan daftar tiket", async ({ page }) => {
  await open(page, "User");
  await expect(page.getByRole("heading", { name: "All Ticket", exact: true })).toBeVisible();
  await expect(rows(page).first()).toBeVisible();
});

for (const role of ["User", "Agent", "Head of Division"] as const) {
  test(`AC-09.02, AC-09.03, AC-09.07: ${role} mendapat aksi lihat di setiap baris`, async ({
    page,
  }) => {
    await open(page, role);
    await expect(viewButtons(page)).toHaveCount(await rows(page).count());
  });
}

test("AC-09.04: Admin melihat tiket tetapi tanpa aksi lihat detail", async ({ page }) => {
  await open(page, "Admin");
  await expect(rows(page).first()).toBeVisible();
  await expect(viewButtons(page)).toHaveCount(0);
});

test("AC-09.06: daftar kosong menampilkan pesan khusus", async ({ page }) => {
  await stubAuthenticatedSession(page, "User");
  await stubTickets(page);
  await page.route("**/api/v1/tickets?*", (route) =>
    route.fulfill({
      json: { data: [], meta: { page: 1, pageSize: 6, total: 0, totalPages: 0 } },
    }),
  );
  await page.goto("/tickets");
  await expect(page.getByText("Tidak ada tiket untuk ditampilkan", { exact: true })).toBeVisible();
});

test("AC-10.01: section filter menampilkan semua opsi", async ({ page }) => {
  await open(page, "User");
  for (const label of ["Search", "Status", "Category", "Sort by", "Order"])
    await expect(page.getByLabel(label, { exact: true })).toBeVisible();
  await expect(page.getByRole("button", { name: "Apply Filter", exact: true })).toBeVisible();
});

test("AC-10.02: dropdown filter status berisi semua status", async ({ page }) => {
  await open(page, "User");
  const options = await page
    .getByLabel("Status", { exact: true })
    .locator("option")
    .allTextContents();
  expect(options).toEqual(["All Status", ...TICKET_STATUSES]);
});

// AC-10.03 dan AC-10.04: daftar opsi di bawah mencerminkan UI saat ini.
// Cocokkan dengan teks AC / Figma sebelum commit.
test("AC-10.03: dropdown sort by berisi opsi pengurutan", async ({ page }) => {
  await open(page, "User");
  const options = await page
    .getByLabel("Sort by", { exact: true })
    .locator("option")
    .allTextContents();
  expect(options).toEqual(["No sort", "Created Date", "Status"]);
});

test("AC-10.04: dropdown order berisi opsi urutan", async ({ page }) => {
  await open(page, "User");
  const options = await page
    .getByLabel("Order", { exact: true })
    .locator("option")
    .allTextContents();
  expect(options).toEqual(["Newest First", "Oldest First"]);
});

test("AC-10.05: kata kunci mempersempit daftar dan q kosong tidak dikirim", async ({ page }) => {
  await open(page, "User");
  await expect(page.getByLabel("Search", { exact: true })).toHaveAttribute("maxlength", "120");
  await page.getByLabel("Search", { exact: true }).fill("keyboard");
  await apply(page, "q=keyboard");
  await expect(rows(page)).toHaveCount(1);
  await expect(page.getByText("Ganti keyboard", { exact: true })).toBeVisible();
  await page.getByLabel("Search", { exact: true }).fill("");
  const request = page.waitForRequest(
    (r) => r.url().includes("/api/v1/tickets?") && !r.url().includes("q=keyboard"),
  );
  await page.getByRole("button", { name: "Apply Filter", exact: true }).click();
  expect(new URL((await request).url()).searchParams.has("q")).toBe(false);
});

test("AC-10.05: filter status hanya menampilkan tiket berstatus itu", async ({ page }) => {
  await open(page, "User");
  await page.getByLabel("Status", { exact: true }).selectOption({ label: "Done" });
  await apply(page, "status=Done");
  await expect(rows(page).first()).toBeVisible();
  await expect(page.locator(".ticket-status", { hasNotText: "Done" })).toHaveCount(0);
});

test("AC-11.01, AC-11.03: tombol mata membuka halaman detail tiket", async ({ page }) => {
  await open(page, "User");
  await viewButtons(page).first().click();
  await expect(page).toHaveURL(/\/tickets\/[^/?#]+$/);
});
