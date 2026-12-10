import { execFile } from "node:child_process";
import { promisify } from "node:util";
import { expect, test } from "@playwright/test";

const execute = promisify(execFile);
async function repository(command: string, id = "") {
  const output = await execute("bun", ["e2e/live/fe-16.repository.ts", command, id], {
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
test("real scoped monitoring normalizes code and hides missing/unauthorized identically (AC-16.01-05)", async ({
  page,
}, testInfo) => {
  const state = await repository("setup");
  await login(page, state.accounts.user.token);
  await page.goto("/");
  await expect(page.getByLabel("Search Tickets", { exact: true })).toHaveCount(0);
  await expect(page.getByRole("button", { name: "Search ticket", exact: true })).toHaveCount(1);
  await page.getByRole("button", { name: "Search ticket", exact: true }).click();
  await page.getByLabel("Ticket ID", { exact: true }).fill(state.ticket.code.toLowerCase());
  await page.getByRole("button", { name: "Check", exact: true }).click();
  await expect(page.locator(".monitor-information")).toContainText("Live deployment issue");
  await expect(page.locator(".monitor-information .detail-status")).toHaveText("Open");
  expect((await repository("inspect", state.ticket.id)).ticket.status).toBe("Open");
  await page.screenshot({ path: testInfo.outputPath("monitor-live.png"), fullPage: true });
  await login(page, state.accounts.outsider.token);
  await page.reload();
  await page.getByRole("button", { name: "Search ticket", exact: true }).click();
  for (const code of [state.ticket.code, "TKT-20261210-9999"]) {
    await page.getByLabel("Ticket ID", { exact: true }).fill(code);
    await page.getByRole("button", { name: "Check", exact: true }).click();
    await expect(page.getByRole("dialog").getByRole("alert")).toHaveText(
      "Tiket tidak ditemukan atau Anda tidak memiliki akses",
    );
    await expect(page.locator(".monitor-information")).toHaveCount(0);
  }
});
