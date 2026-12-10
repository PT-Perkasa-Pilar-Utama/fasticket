import { execFile } from "node:child_process";
import { promisify } from "node:util";
import { expect, test } from "@playwright/test";

const execute = promisify(execFile);
async function repository(command: string, id = "") {
  const output = await execute("bun", ["e2e/live/fe-20.repository.ts", command, id], {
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
test("real Agent comment and permitted creator User reply persist with audits and row scope (AC-20.01-02)", async ({
  page,
}) => {
  const state = await repository("setup");
  await login(page, state.accounts.agent.token);
  await page.goto("/tickets/" + state.assigned.id);
  await page
    .getByLabel("Comment", { exact: true })
    .fill("Susi Susanto : susi@ppu.co.id\nSiti Susanti : siti@ppu.co.id");
  await page.getByRole("button", { name: "Submit comment" }).click();
  await expect(page.locator(".comment-card")).toHaveCount(1);
  await login(page, state.accounts.user.token);
  await page.reload();
  await page.getByLabel("Comment", { exact: true }).fill("Terima kasih, email sudah diterima");
  await page.getByRole("button", { name: "Submit comment" }).click();
  await expect(page.locator(".comment-card")).toHaveCount(2);
  const record = await repository("inspect", state.assigned.id);
  expect(record.comments).toHaveLength(2);
  expect(
    record.audits.filter((a: { action: string }) => a.action === "ticket.comment_added"),
  ).toHaveLength(2);
  await page.screenshot({ path: "../../docs/evidence/FE-S1-20-live.png", fullPage: true });
  await login(page, state.accounts.outsider.token);
  const denied = await page.request.post("/api/v1/tickets/" + state.assigned.id + "/comments", {
    data: { body: "Unauthorized" },
    headers: { Origin: "http://127.0.0.1:6174" },
  });
  expect(denied.status()).toBe(404);
  expect((await repository("inspect", state.assigned.id)).comments).toHaveLength(2);
});
