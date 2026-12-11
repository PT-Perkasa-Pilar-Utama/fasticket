import { execFile } from "node:child_process";
import { promisify } from "node:util";
import { expect, type Page, test } from "@playwright/test";
import { login } from "./helpers";

const execute = promisify(execFile);
const ORIGIN = "http://127.0.0.1:6174";
const MINUTE_DAY = 86_400_000;
type Persona = { id: string; username: string; token: string };
type Seed = { accounts: Record<"admin" | "admin2" | "head" | "user", Persona> };

async function repository(command: string, id = "") {
  const output = await execute("bun", ["e2e/live/fe-18.repository.ts", command, id], {
    env: process.env,
  });
  return JSON.parse(output.stdout);
}

const jakartaDay = new Intl.DateTimeFormat("en-CA", {
  timeZone: "Asia/Jakarta",
  year: "numeric",
  month: "2-digit",
  day: "2-digit",
});
const day = (offset: number) => jakartaDay.format(new Date(Date.now() + offset * MINUTE_DAY));

async function createDivisions(page: Page, token: string, prefix: string, count: number) {
  await login(page, token);
  const ids: string[] = [];
  for (let index = 0; index < count; index += 1) {
    const response = await page.request.post("/api/v1/divisions", {
      data: { name: `${prefix} ${index}` },
      headers: { Origin: ORIGIN },
    });
    expect(response.status()).toBe(201);
    ids.push((await response.json()).data.id);
  }
  return ids;
}

const filter = (page: Page) => page.getByRole("button", { name: "Apply Filter", exact: true });
const total = async (page: Page) =>
  Number(
    ((await page.getByText(/of \d+ records/).textContent()) ?? "").match(/of (\d+) records/)?.[1],
  );

test("real activity is recorded and browsable by date and actor (AC-18.01-04)", async ({
  page,
}) => {
  const state: Seed = await repository("setup");
  const stamp = Date.now();
  const first = await createDivisions(page, state.accounts.admin.token, `Audit A ${stamp}`, 6);
  await createDivisions(page, state.accounts.admin2.token, `Audit B ${stamp}`, 6);
  const recorded = await repository("inspect", first[0] ?? "");
  expect(recorded.audits.map((audit: { action: string }) => audit.action)).toContain(
    "division.created",
  );

  await login(page, state.accounts.admin.token);
  await page.goto("/");
  await page.getByRole("link", { name: "Record Activity" }).click();
  await expect(page.getByRole("heading", { name: "All Record", exact: true })).toBeVisible();
  await expect(page.getByRole("columnheader")).toHaveText([
    "Activity Type",
    "Username",
    "Date Activity",
    "Time Activity",
    "Actions",
  ]);
  expect(await total(page)).toBeGreaterThanOrEqual(12);
  await expect(page.getByRole("button", { name: "Page 2", exact: true })).toBeVisible();
  await expect(page.locator("tbody tr").first()).toContainText("Create Division");
  await expect(page.locator("tbody tr").first()).toContainText(state.accounts.admin2.username);

  await page.getByLabel("Date Activity", { exact: true }).fill(day(0));
  await filter(page).click();
  expect(await total(page)).toBeGreaterThanOrEqual(12);

  await page.getByLabel("Date Activity", { exact: true }).fill(day(-2));
  await filter(page).click();
  await expect(page.getByText("Tidak ada data untuk ditampilkan.")).toBeVisible();

  await page.getByLabel("Date Activity", { exact: true }).fill("");
  await page.getByLabel("Search", { exact: true }).fill(state.accounts.admin.username);
  await filter(page).click();
  const adminCells = page.getByRole("cell", {
    name: state.accounts.admin.username,
    exact: true,
  });
  await expect(adminCells.first()).toBeVisible();
  const shown = await page.locator("tbody tr").count();
  expect(shown).toBeGreaterThanOrEqual(6);
  await expect(adminCells).toHaveCount(shown);

  await page
    .locator("tbody tr")
    .first()
    .getByRole("button", { name: "View detail Create Division" })
    .click();
  await expect(
    page.getByRole("heading", { name: "Record Activity Detail", exact: true }),
  ).toBeVisible();
  await page.getByRole("button", { name: "Close", exact: true }).click();

  await page.screenshot({ path: "../../docs/evidence/FE-S1-18-live.png", fullPage: true });
});

test("real API keeps the audit trail for Admin only (AC-18.01)", async ({ page }) => {
  const state: Seed = await repository("setup");
  for (const key of ["head", "user"] as const) {
    await login(page, state.accounts[key].token);
    await page.goto("/audit");
    await expect(page.getByRole("alert")).toHaveText("Anda tidak memiliki akses.");
    await expect(page.getByRole("link", { name: "Record Activity" })).toHaveCount(0);
    expect((await page.request.get("/api/v1/audit")).status()).toBe(403);
  }
});
