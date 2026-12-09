import { execFile } from "node:child_process";
import { promisify } from "node:util";
import { expect, test } from "@playwright/test";

const execute = promisify(execFile);
async function repository(command: string, id = "") {
  const output = await execute("bun", ["e2e/live/fe-12.repository.ts", command, id], {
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
test("real priority defaults Medium, persists High and rejects unauthorized user (AC-12.01-02)", async ({
  page,
}) => {
  const state = await repository("setup");
  await login(page, state.accounts.head.token);
  await page.goto("/tickets/" + state.ticket.id);
  await expect(page.getByRole("heading", { name: "Ticket Priority", exact: true })).toBeVisible();
  await expect(page.getByLabel("Priority", { exact: true })).toHaveValue("Medium");
  await page.getByLabel("Priority", { exact: true }).selectOption("High");
  await page.getByRole("button", { name: "Setup Priority" }).click();
  await expect(page.locator(".priority-panel").getByRole("status")).toHaveText(
    "Priority was Updated",
  );
  await expect(
    page.getByRole("heading", { name: "Live deployment issue", exact: true }),
  ).toBeVisible();
  const record = await repository("inspect", state.ticket.id);
  expect(record.ticket.priority).toBe("High");
  expect(
    record.audits.some((a: { action: string }) => a.action === "ticket.priority_changed"),
  ).toBe(true);
  await page.screenshot({ path: "../../docs/evidence/FE-S1-12-live.png", fullPage: true });
  await login(page, state.accounts.user.token);
  await page.reload();
  await expect(page.getByRole("button", { name: "Setup Priority" })).toHaveCount(0);
  const denied = await page.request.post("/api/v1/tickets/" + state.ticket.id + "/priority", {
    data: { priority: "Urgent" },
    headers: { Origin: "http://127.0.0.1:6174" },
  });
  expect(denied.status()).toBe(403);
  expect((await repository("inspect", state.ticket.id)).ticket.priority).toBe("High");
});
