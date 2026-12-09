import { execFile } from "node:child_process";
import { promisify } from "node:util";
import { expect, test } from "@playwright/test";

const execute = promisify(execFile);
async function repository(command: string, id = "") {
  const output = await execute("bun", ["e2e/live/fe-15.repository.ts", command, id], {
    env: process.env,
  });
  return JSON.parse(output.stdout);
}
async function login(page: import("@playwright/test").Page, token: string) {
  await page.context().addCookies([
    {
      name: "ft_session",
      value: token,
      url: "http://127.0.0.1:6174",
      httpOnly: true,
      sameSite: "Lax",
    },
  ]);
}
test("real User dashboard aggregates match API scope and detail modal (AC-15.01-04)", async ({
  page,
}) => {
  const state = await repository("setup");
  await login(page, state.accounts.user.token);
  await page.goto("/");
  await expect(page.getByLabel("Total Tickets", { exact: true })).toHaveText("12");
  await expect(page.getByLabel("Open tickets", { exact: true })).toHaveText("11");
  await expect(page.locator(".dashboard-recent-ticket")).toHaveCount(10);
  const response = await page.request.get("/api/v1/dashboard");
  const data = (await response.json()).data;
  expect(data.total).toBe(12);
  expect(data.byDivision.reduce((n: number, r: { count: number }) => n + r.count, 0)).toBe(12);
  await page.screenshot({ path: "../../docs/evidence/FE-S1-15-live.png", fullPage: true });
  await page.getByRole("button").filter({ hasText: "Live deployment issue" }).click();
  await expect(
    page.getByRole("dialog").getByText("Real API detail body", { exact: true }),
  ).toBeVisible();
  await page.keyboard.press("Escape");
  await login(page, state.accounts.outsider.token);
  await page.reload();
  await expect(page.getByLabel("Total Tickets", { exact: true })).toHaveText("0");
});
