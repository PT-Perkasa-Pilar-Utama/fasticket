import { execFile } from "node:child_process";
import { promisify } from "node:util";
import { expect, type Page, test } from "@playwright/test";
import { login, search } from "./helpers";

const execute = promisify(execFile);
type Persona = { id: string; token: string };
type Seed = {
  accounts: Record<"admin" | "head" | "agent" | "user" | "outsider", Persona>;
};
const PROJECT_ISSUE = "Live deployment issue";
const ASSIGNED = "Assigned deployment issue";
const EMAIL = "Live new email request";

let data: Seed;
test.beforeAll(async () => {
  const output = await execute("bun", ["e2e/live/fe-11.repository.ts", "setup", ""], {
    env: process.env,
  });
  data = JSON.parse(output.stdout);
});

const cell = (page: Page, title: string) => page.getByRole("cell", { name: title, exact: true });
const viewButtons = (page: Page) => page.getByRole("button", { name: /^View / });

test("AC-09.03, AC-09.06 (API nyata): User melihat tiket buatannya, pengguna tanpa tiket melihat empty state", async ({
  page,
}) => {
  await login(page, data.accounts.user.token);
  await page.goto("/tickets");
  await search(page, PROJECT_ISSUE);
  await expect(cell(page, PROJECT_ISSUE)).toBeVisible();
  await expect(viewButtons(page).first()).toBeVisible();
  await login(page, data.accounts.outsider.token);
  await page.goto("/tickets");
  await expect(page.getByText("Tidak ada tiket untuk ditampilkan", { exact: true })).toBeVisible();
});

test("AC-09.02 (API nyata): Agent hanya melihat tiket yang ditugaskan kepadanya", async ({
  page,
}) => {
  await login(page, data.accounts.agent.token);
  await page.goto("/tickets");
  await expect(cell(page, ASSIGNED)).toBeVisible();
  await expect(cell(page, PROJECT_ISSUE)).toHaveCount(0);
  await expect(page.locator(".ticket-table tbody tr")).toHaveCount(1);
});

test("AC-09.07 (API nyata): Head of Division melihat tiket yang ditujukan ke divisinya", async ({
  page,
}) => {
  await login(page, data.accounts.head.token);
  await page.goto("/tickets");
  await search(page, "deployment issue");
  await expect(cell(page, PROJECT_ISSUE).first()).toBeVisible();
  await expect(cell(page, ASSIGNED).first()).toBeVisible();
  await search(page, "new email request");
  await expect(cell(page, EMAIL).first()).toBeVisible();
});

test("AC-09.04, AC-10.05 (API nyata): Admin melihat tiket lintas divisi tanpa aksi detail, Apply tanpa kata kunci tidak error", async ({
  page,
}) => {
  await login(page, data.accounts.admin.token);
  await page.goto("/tickets");
  await search(page, EMAIL);
  await expect(cell(page, EMAIL).first()).toBeVisible();
  await expect(viewButtons(page)).toHaveCount(0);
  await search(page, "");
  await expect(page.locator(".ticket-table tbody tr").first()).toBeVisible();
  await expect(page.getByRole("alert")).toHaveCount(0);
  await page.screenshot({ path: "../../docs/evidence/FE-S1-09-10-live.png", fullPage: true });
});

test("AC-11.01 (API nyata): Head of Division membuka halaman detail dari tombol mata", async ({
  page,
}) => {
  await login(page, data.accounts.head.token);
  await page.goto("/tickets");
  await search(page, EMAIL);
  await viewButtons(page).first().click();
  await expect(page).toHaveURL(/\/tickets\/[0-9a-f-]{36}$/);
  await expect(page.getByRole("heading", { name: EMAIL, exact: true })).toBeVisible();
  await expect(page.getByText("Create PPU email for new employee", { exact: true })).toBeVisible();
});
