import { execFile } from "node:child_process";
import { promisify } from "node:util";
import { expect, test } from "@playwright/test";

const execute = promisify(execFile);
async function repository(command: string, id = "") {
  const output = await execute("bun", ["e2e/live/fe-23.repository.ts", command, id], {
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
test("real creator No reopens, Yes completes and direct outsider confirmation is denied (AC-23.01-04)", async ({
  page,
}) => {
  const state = await repository("setup");
  const endpoint = "/api/v1/tickets/" + state.assigned.id;
  const headers = { Origin: "http://127.0.0.1:6174" };
  await login(page, state.accounts.agent.token);
  expect((await page.request.post(endpoint + "/fixed", { headers })).status()).toBe(200);
  await login(page, state.accounts.outsider.token);
  expect(
    (
      await page.request.post(endpoint + "/confirm", { data: { completed: true }, headers })
    ).status(),
  ).toBe(404);
  await login(page, state.accounts.user.token);
  await page.goto("/tickets/" + state.assigned.id);
  await page.getByRole("button", { name: "Done", exact: true }).click();
  await page.getByRole("dialog").getByRole("button", { name: "No", exact: true }).click();
  await expect(page.locator(".detail-status")).toHaveText("In Progress");
  const reopened = await repository("inspect", state.assigned.id);
  expect(reopened.ticket.fixed_at).toBeNull();
  await expect(page.getByRole("button", { name: "Done", exact: true })).toBeDisabled();
  await login(page, state.accounts.agent.token);
  expect((await page.request.post(endpoint + "/fixed", { headers })).status()).toBe(200);
  await login(page, state.accounts.user.token);
  await page.reload();
  await page.getByRole("button", { name: "Done", exact: true }).click();
  await page.getByRole("dialog").getByRole("button", { name: "Yes", exact: true }).click();
  await expect(page.locator(".detail-status")).toHaveText("Done");
  const completed = await repository("inspect", state.assigned.id);
  expect(completed.ticket.done_at).not.toBeNull();
  expect(
    completed.audits.filter((a: { action: string }) => a.action === "ticket.status_changed").length,
  ).toBeGreaterThanOrEqual(4);
  await page.screenshot({ path: "../../docs/evidence/FE-S1-23-live.png", fullPage: true });
});
