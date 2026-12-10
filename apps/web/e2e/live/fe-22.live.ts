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
test("real Fixed confirmation persists timestamp/audit and notifies creator; Pending blocks mutation (AC-22.01-02)", async ({
  page,
}) => {
  const state = await repository("setup");
  await login(page, state.accounts.agent.token);
  await page.goto("/tickets/" + state.assigned.id);
  await page.getByRole("button", { name: "Fixed", exact: true }).click();
  await page.getByRole("dialog").getByRole("button", { name: "Cancel", exact: true }).click();
  expect((await repository("inspect", state.assigned.id)).ticket.status).toBe("In Progress");
  await page.getByRole("button", { name: "Fixed", exact: true }).click();
  await page.getByRole("dialog").getByRole("button", { name: "Fixed", exact: true }).click();
  await expect(page.locator(".detail-status")).toHaveText("Fixed");
  const record = await repository("inspect", state.assigned.id);
  expect(record.ticket.fixed_at).not.toBeNull();
  expect(record.audits.some((a: { action: string }) => a.action === "ticket.status_changed")).toBe(
    true,
  );
  expect(record.notifications.some((n: { type: string }) => n.type === "ticket_fixed")).toBe(true);
  await page.screenshot({ path: "../../docs/evidence/FE-S1-22-live.png", fullPage: true });
  const next = await repository("setup");
  await login(page, next.accounts.agent.token);
  const pending = await page.request.post("/api/v1/tickets/" + next.assigned.id + "/pending", {
    data: { estimate: 2, range: "Hours", reason: "Menunggu akses" },
    headers: { Origin: "http://127.0.0.1:6174" },
  });
  expect(pending.status()).toBe(200);
  await page.goto("/tickets/" + next.assigned.id);
  await expect(page.getByRole("button", { name: "Fixed", exact: true })).toBeDisabled();
  const denied = await page.request.post("/api/v1/tickets/" + next.assigned.id + "/fixed", {
    headers: { Origin: "http://127.0.0.1:6174" },
  });
  expect(denied.status()).toBe(422);
  expect((await repository("inspect", next.assigned.id)).ticket.status).toBe("Pending");
});
