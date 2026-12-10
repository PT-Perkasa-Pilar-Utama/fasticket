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
test("real Agent comment persists; read-only creator reply awaits BE authorization (AC-20.01-02)", async ({
  page,
}, testInfo) => {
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
  const me = await page.request.get("/api/v1/auth/me");
  expect((await me.json()).data.permissions).not.toContain("ticket.update");
  await page.getByLabel("Comment", { exact: true }).fill("Terima kasih, email sudah diterima");
  await page.getByRole("button", { name: "Submit comment" }).click();
  await expect(page.getByRole("alert")).toHaveText("Anda tidak memiliki izin untuk aksi ini.");
  await expect(page.getByLabel("Comment", { exact: true })).toHaveValue(
    "Terima kasih, email sudah diterima",
  );
  await expect(page.locator(".comment-card")).toHaveCount(1);
  const record = await repository("inspect", state.assigned.id);
  expect(record.comments).toHaveLength(1);
  expect(
    record.audits.filter((a: { action: string }) => a.action === "ticket.comment_added"),
  ).toHaveLength(1);
  await page.screenshot({ path: testInfo.outputPath("comments-api-pending.png"), fullPage: true });
  await login(page, state.accounts.outsider.token);
  const denied = await page.request.post("/api/v1/tickets/" + state.assigned.id + "/comments", {
    data: { body: "Unauthorized" },
    headers: { Origin: "http://127.0.0.1:6174" },
  });
  expect(denied.status()).toBe(403);
  expect((await repository("inspect", state.assigned.id)).comments).toHaveLength(1);
});
