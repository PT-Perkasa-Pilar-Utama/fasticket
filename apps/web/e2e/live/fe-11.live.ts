import { execFile } from "node:child_process";
import { promisify } from "node:util";
import { expect, test } from "@playwright/test";

const execute = promisify(execFile);
async function repository(command: string, id = "") {
  const output = await execute("bun", ["e2e/live/fe-11.repository.ts", command, id], {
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
test("real detail reads, acknowledgement persists with audit, Agent and scope denial (AC-11.01-04, AC-11.10)", async ({
  page,
}) => {
  const state = await repository("setup");
  await login(page, state.accounts.user.token);
  await page.goto("/tickets/" + state.email.id);
  await expect(
    page.getByRole("heading", { name: "Live new email request", exact: true }),
  ).toBeVisible();
  await expect(page.getByText("New Email Creation", { exact: true })).toBeVisible();
  await expect(page.getByText("Create PPU email for new employee", { exact: true })).toBeVisible();
  await page.goto("/tickets/" + state.ticket.id);
  await expect(
    page.getByRole("heading", { name: "Live deployment issue", exact: true }),
  ).toBeVisible();
  await expect(page.locator(".detail-status")).toHaveText("Open");
  expect((await repository("inspect", state.ticket.id)).ticket.status).toBe("Open");
  await login(page, state.accounts.admin.token);
  await page.reload();
  await expect(page.locator(".detail-status")).toHaveText("Open");
  const adminRead = await repository("inspect", state.ticket.id);
  expect(adminRead.ticket.status).toBe("Open");
  expect(adminRead.ticket.acknowledged_at).toBeNull();
  expect(
    adminRead.audits.some((a: { action: string }) => a.action === "ticket.status_changed"),
  ).toBe(false);
  await expect(page.locator(".detail-fields")).not.toContainText("Priority");
  await expect(page.locator(".detail-fields")).not.toContainText("Assigned to");
  await login(page, state.accounts.head.token);
  await page.reload();
  await expect(page.locator(".detail-status")).toHaveText("Acknowledged");
  const record = await repository("inspect", state.ticket.id);
  expect(record.ticket.acknowledged_at).not.toBeNull();
  expect(record.audits.some((a: { action: string }) => a.action === "ticket.status_changed")).toBe(
    true,
  );
  await page.screenshot({ path: "../../docs/evidence/FE-S1-11-live.png", fullPage: true });
  await login(page, state.accounts.agent.token);
  await page.goto("/tickets/" + state.assigned.id);
  await expect(
    page.getByRole("heading", { name: "Assigned deployment issue", exact: true }),
  ).toBeVisible();
  await login(page, state.accounts.outsider.token);
  await page.reload();
  await expect(page.getByRole("alert")).toBeVisible();
  await expect(
    page.getByRole("heading", { name: "Assigned deployment issue", exact: true }),
  ).toHaveCount(0);
});
