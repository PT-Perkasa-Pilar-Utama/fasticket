import { execFile } from "node:child_process";
import { promisify } from "node:util";
import { expect, type Page, test } from "@playwright/test";
import { login } from "./helpers";

const execute = promisify(execFile);
const ORIGIN = "http://127.0.0.1:6174";
type Persona = { id: string; token: string };
type Seed = {
  accounts: Record<
    "admin" | "head" | "agent" | "agent2" | "foreign" | "user" | "outsider",
    Persona
  >;
  ticket: { id: string; code: string };
};

async function repository(command: string, id = "") {
  const output = await execute("bun", ["e2e/live/fe-13.repository.ts", command, id], {
    env: process.env,
  });
  return JSON.parse(output.stdout);
}

const select = (page: Page) => page.getByLabel("Assign Member", { exact: true });
const panel = (page: Page) => page.getByRole("heading", { name: "Assign Member", exact: true });
const statusToast = (page: Page) => page.locator(".assign-panel").getByRole("status");
const post = (page: Page, id: string, assigneeId: string) =>
  page.request.post(`/api/v1/tickets/${id}/assign`, {
    data: { assigneeId },
    headers: { Origin: ORIGIN },
  });

test("real assignment persists, moves the ticket to In Progress, notifies and audits without user.read (AC-13.01-02)", async ({
  page,
}) => {
  const state: Seed = await repository("setup");
  await login(page, state.accounts.head.token);
  await page.goto(`/tickets/${state.ticket.id}`);
  await expect(panel(page)).toBeVisible();
  await expect(page.locator(".detail-status")).toHaveText("Acknowledged");
  expect((await page.request.get("/api/v1/users")).status()).toBe(403);
  const options = await select(page).locator("option").allTextContents();
  expect(options).toContain("Live Agent A");
  expect(options).toContain("Live Agent B");
  expect(options).not.toContain("Live Foreign Agent");
  expect(options).not.toContain("Live User");
  await select(page).selectOption(state.accounts.agent.id);
  await page.getByRole("button", { name: "Assign Member", exact: true }).click();
  await expect(statusToast(page)).toHaveText(/^.+ has been Assigned to \S+$/);
  await expect(page.locator(".detail-status")).toHaveText("In Progress");
  const record = await repository("inspect", state.ticket.id);
  expect(record.ticket.status).toBe("In Progress");
  expect(record.ticket.assignee_id).toBe(state.accounts.agent.id);
  const actions = record.audits.map((audit: { action: string }) => audit.action);
  expect(actions).toContain("ticket.assigned");
  expect(actions).toContain("ticket.status_changed");
  const notified = record.notices
    .filter((notice: { type: string }) => notice.type === "ticket_assigned")
    .map((notice: { user_id: string }) => notice.user_id);
  expect(notified).toContain(state.accounts.agent.id);
  expect(notified).toContain(state.accounts.user.id);
  await page.reload();
  await expect(select(page)).toHaveValue(state.accounts.agent.id);
  await page.screenshot({ path: "../../docs/evidence/FE-S1-13-live.png", fullPage: true });
});

test("real API refuses a foreign Agent and users without assignment rights (AC-13.01)", async ({
  page,
}) => {
  const state: Seed = await repository("setup");
  await login(page, state.accounts.head.token);
  const foreign = await post(page, state.ticket.id, state.accounts.foreign.id);
  expect(foreign.status()).toBe(422);
  for (const key of ["agent", "user"] as const) {
    await login(page, state.accounts[key].token);
    await page.goto(`/tickets/${state.ticket.id}`);
    await expect(panel(page)).toHaveCount(0);
    expect((await post(page, state.ticket.id, state.accounts.agent.id)).status()).toBe(403);
  }
  await login(page, state.accounts.outsider.token);
  await page.goto(`/tickets/${state.ticket.id}`);
  await expect(panel(page)).toHaveCount(0);
  const record = await repository("inspect", state.ticket.id);
  expect(record.ticket.status).toBe("Acknowledged");
  expect(record.ticket.assignee_id).toBeNull();
});
