import { expect, test } from "@playwright/test";
import { stubAuthenticatedSession } from "./fixtures/session";
import { createTicketForCopy, verifyCopyToast } from "./fixtures/ticket-copy";
import { stubTickets } from "./fixtures/tickets";

test.beforeEach(async ({ page }) => {
  await stubAuthenticatedSession(page, "User");
  await stubTickets(page);
});

test("create ticket, required destination, code and clipboard (AC-08.01-04, AC-08.06-07)", async ({
  page,
  context,
}) => {
  await context.grantPermissions(["clipboard-read", "clipboard-write"]);
  await page.goto("/tickets");
  await expect(page.getByRole("heading", { name: "All Ticket", exact: true })).toBeVisible();
  await expect(page.getByRole("dialog")).toHaveCount(0);
  await page.getByRole("button", { name: "New Ticket", exact: true }).click();
  await expect(page.getByRole("dialog")).toBeVisible();
  await page
    .getByRole("dialog")
    .getByLabel("Ticket name", { exact: true })
    .fill("Pembuatan Email PPU untuk Karyawan Baru");
  await page
    .getByLabel("Description", { exact: true })
    .fill("Pembuatan email baru untuk karyawan baru");
  await page
    .getByRole("dialog")
    .getByLabel("Category", { exact: true })
    .selectOption({ label: "New Email Creation" });
  await page.getByRole("button", { name: "Create", exact: true }).click();
  await expect(page.getByText("Destination Division is Required", { exact: true })).toBeVisible();
  await page
    .getByLabel("Destination Division", { exact: true })
    .selectOption({ label: "Infrastructure" });
  await page.getByRole("button", { name: "Create", exact: true }).click();
  await expect(page.getByRole("heading", { name: "Ticket created" })).toBeVisible();
  const code = await page.locator(".ticket-code").textContent();
  expect(code).toMatch(/^TKT-\d{8}-\d{4}$/);
  await verifyCopyToast(page, code);
  await page.getByRole("button", { name: "Cancel", exact: true }).last().click();
  await expect(
    page.getByRole("row").filter({ hasText: "Pembuatan Email PPU untuk Karyawan Baru" }),
  ).toBeVisible();
});
test("incremental attachments, invalid type, aggregate size (AC-08.04-05, AC-08.08-09)", async ({
  page,
}) => {
  await page.goto("/tickets");
  await expect(page.getByRole("heading", { name: "All Ticket", exact: true })).toBeVisible();
  await expect(page.getByRole("dialog")).toHaveCount(0);
  await page.getByRole("button", { name: "New Ticket", exact: true }).click();
  await expect(page.getByRole("dialog")).toBeVisible();
  await page
    .getByRole("dialog")
    .getByLabel("Ticket name", { exact: true })
    .fill("Issue Deployment Sistem X");
  await page
    .getByLabel("Description", { exact: true })
    .fill("Muncul error XXX ketika mengakses sistem");
  await page
    .getByRole("dialog")
    .getByLabel("Category", { exact: true })
    .selectOption({ label: "Project Issue" });
  await page
    .getByLabel("Destination Division", { exact: true })
    .selectOption({ label: "Infrastructure" });
  await page
    .getByRole("dialog")
    .getByLabel("Project", { exact: true })
    .selectOption({ label: "JFAST" });
  const input = page.locator('input[type="file"]');
  await input.setInputFiles({
    name: "issue.docx",
    mimeType: "application/octet-stream",
    buffer: Buffer.from("document"),
  });
  await page.getByRole("button", { name: "Create", exact: true }).click();
  await expect(
    page.getByText("Please Upload File in JPG, JPEG, PNG with Size Maximum 10 Mb", { exact: true }),
  ).toBeVisible();
  await page.getByRole("button", { name: "Remove issue.docx" }).click();
  const big = Buffer.alloc(11 * 1024 * 1024);
  await input.setInputFiles({ name: "large.png", mimeType: "image/png", buffer: big });
  await page.getByRole("button", { name: "Create", exact: true }).click();
  await expect(page.getByRole("heading", { name: "Ticket created" })).toHaveCount(0);
  await expect(page.getByRole("dialog")).toHaveCount(1);
  await page.getByRole("button", { name: "Remove large.png" }).click();
  await input.setInputFiles({
    name: "one.jpg",
    mimeType: "image/jpeg",
    buffer: Buffer.from([255, 216, 255, 0]),
  });
  await input.setInputFiles({
    name: "two.png",
    mimeType: "image/png",
    buffer: Buffer.from([137, 80, 78, 71, 13, 10, 26, 10]),
  });
  await expect(page.locator(".file-row")).toHaveCount(2);
  await page.getByRole("button", { name: "Create", exact: true }).click();
  await expect(page.getByRole("heading", { name: "Ticket created" })).toBeVisible();
});

test("All Tickets navigation opens list and cancel closes form", async ({ page }) => {
  await page.goto("/");
  await page.getByRole("link", { name: "All Tickets", exact: true }).click();
  await expect(page).toHaveURL(/\/tickets$/);
  await expect(page.getByRole("heading", { name: "All Ticket", exact: true })).toBeVisible();
  await expect(page.getByRole("dialog")).toHaveCount(0);
  await page.getByRole("button", { name: "New Ticket", exact: true }).click();
  await page.getByRole("button", { name: "Cancel", exact: true }).click();
  await expect(page.getByRole("dialog")).toHaveCount(0);
  await expect(page.getByRole("heading", { name: "All Ticket", exact: true })).toBeVisible();
});

test("legacy New Ticket URL redirects to list without opening form", async ({ page }) => {
  await page.goto("/tickets/new");
  await expect(page).toHaveURL(/\/tickets$/);
  await expect(page.getByRole("heading", { name: "All Ticket", exact: true })).toBeVisible();
  await expect(page.getByRole("dialog")).toHaveCount(0);
});

test("Figma ticket filters, badges and view action work", async ({ page }) => {
  await page.goto("/tickets");
  await expect(page.getByRole("columnheader", { name: "Actions", exact: true })).toBeVisible();
  await expect(page.locator(".ticket-status--open").first()).toBeVisible();
  await page.getByLabel("Status", { exact: true }).selectOption("Pending");
  await page.getByRole("button", { name: "Apply Filter", exact: true }).click();
  await expect(page.locator(".ticket-table tbody tr")).toHaveCount(1);
  await expect(page.locator(".ticket-status--pending")).toHaveText("Pending");
  await page.getByRole("button", { name: /^View TKT-/ }).click();
  await expect(page).toHaveURL(/\/tickets\/[^/]+$/);
  await page.getByRole("link", { name: "Back to tickets", exact: true }).click();
  await page.getByLabel("Search", { exact: true }).fill("does not exist");
  await page.getByRole("button", { name: "Apply Filter", exact: true }).click();
  await expect(page.getByText("Tidak ada tiket untuk ditampilkan", { exact: true })).toBeVisible();
});

test("Figma form geometry and mobile sizing", async ({ page }) => {
  await page.goto("/tickets");
  await page.getByRole("button", { name: "New Ticket", exact: true }).click();
  const modal = page.getByRole("dialog");
  const title = await modal.getByLabel("Ticket name", { exact: true }).boundingBox();
  const category = await modal.getByLabel("Category", { exact: true }).boundingBox();
  const destination = await modal.getByLabel("Destination Division", { exact: true }).boundingBox();
  const project = await modal.getByLabel("Project", { exact: true }).boundingBox();
  const description = await modal.getByLabel("Description", { exact: true }).boundingBox();
  expect(title).not.toBeNull();
  expect(category?.width).toBe(title?.width);
  expect(project?.y).toBe(destination?.y);
  expect(project?.x).toBeGreaterThan(destination?.x ?? 0);
  expect(description?.height).toBeLessThanOrEqual(40);
  expect(
    await modal
      .getByLabel("Ticket name", { exact: true })
      .evaluate((input) => getComputedStyle(input).fontSize),
  ).toBe("12px");
  const box = await modal.boundingBox();
  expect(box?.width).toBe(720);
  expect(box?.height).toBeLessThanOrEqual(660);
  await page.setViewportSize({ width: 390, height: 844 });
  expect(await page.evaluate(() => document.documentElement.scrollWidth)).toBeLessThanOrEqual(390);
  await expect(modal.getByRole("button", { name: "Create", exact: true })).toBeVisible();
  expect(
    await modal
      .getByLabel("Ticket name", { exact: true })
      .evaluate((input) => getComputedStyle(input).fontSize),
  ).toBe("16px");
});

test("clipboard failure stays an accessible error without a success toast (AC-08.03)", async ({
  page,
}) => {
  await page.addInitScript(() =>
    Object.defineProperty(navigator, "clipboard", {
      value: {
        writeText: async () => {
          throw new Error("Clipboard unavailable");
        },
      },
    }),
  );
  await createTicketForCopy(page);
  await page.getByRole("button", { name: "Copy", exact: true }).click();
  await expect(page.getByRole("alert")).toHaveText(
    "Tidak dapat menyalin kode. Silakan salin secara manual.",
  );
  await expect(page.locator(".success-toast")).toHaveCount(0);
  await expect(page.getByRole("heading", { name: "Ticket created" })).toBeVisible();
});
