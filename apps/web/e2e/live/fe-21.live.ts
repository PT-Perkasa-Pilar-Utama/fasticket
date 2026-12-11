import { execFile } from "node:child_process";
import { promisify } from "node:util";
import { expect, test } from "@playwright/test";

const execute = promisify(execFile);
async function repository(command: string, id = "") {
  const output = await execute("bun", ["e2e/live/fe-22.repository.ts", command, id], {
    env: process.env,
  });
  return JSON.parse(output.stdout);
}

// Blocked: BE-S1-21 is not merged into dev.
test.fixme("real pending and resume persist status, audit, and notification (AC-21.01-04)", async ({
  page,
}) => {
  const state = await repository("setup");
  await page.context().addCookies([
    {
      name: "ft_session",
      value: state.accounts.agent.token,
      url: "http://127.0.0.1:6174",
      httpOnly: true,
      sameSite: "Lax",
    },
  ]);
  await page.goto("/tickets/" + state.assigned.id);
  await page.getByRole("button", { name: "Pending", exact: true }).click();
  const dialog = page.getByRole("dialog");
  await dialog.getByLabel("Estimasi", { exact: true }).fill("2");
  await dialog.getByLabel("Alasan", { exact: true }).fill("Menunggu akses");
  await dialog.getByRole("button", { name: "Submit", exact: true }).click();
  await expect(page.locator(".detail-status")).toHaveText("Pending");
  const paused = await repository("inspect", state.assigned.id);
  expect(paused.ticket.status).toBe("Pending");
  expect(paused.notifications.map((n: { type: string }) => n.type)).toContain("ticket_pending");
  expect(paused.audits.map((a: { action: string }) => a.action)).toContain("ticket.status_changed");
  await page.screenshot({ path: "../../docs/evidence/FE-S1-21-live.png", fullPage: true });

  await page.getByRole("button", { name: "Lanjutkan", exact: true }).click();
  await expect(page.locator(".detail-status")).toHaveText("In Progress");
  expect((await repository("inspect", state.assigned.id)).ticket.status).toBe("In Progress");
});
