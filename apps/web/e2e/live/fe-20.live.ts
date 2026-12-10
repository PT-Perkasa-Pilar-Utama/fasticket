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
async function expectForbidden(page: import("@playwright/test").Page, id: string, body: string) {
  const response = await page.request.post("/api/v1/tickets/" + id + "/comments", {
    data: { body },
    headers: { Origin: "http://127.0.0.1:6174" },
  });
  expect(response.status()).toBe(403);
  expect((await response.json()).error.message).toBe("Anda tidak memiliki izin untuk aksi ini.");
}
test("real Agent comment persists; read-only creator composer stays gated (AC-20.01-02)", async ({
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
  await expect(page.getByLabel("Comment", { exact: true })).toHaveCount(0);
  await expect(page.getByRole("button", { name: "Submit comment" })).toHaveCount(0);
  await expectForbidden(page, state.assigned.id, "Terima kasih, email sudah diterima");
  await expect(page.locator(".comment-card")).toHaveCount(1);
  const record = await repository("inspect", state.assigned.id);
  expect(record.comments).toHaveLength(1);
  expect(
    record.audits.filter((a: { action: string }) => a.action === "ticket.comment_added"),
  ).toHaveLength(1);
  await page.screenshot({ path: testInfo.outputPath("comments-api-gated.png"), fullPage: true });
  await login(page, state.accounts.outsider.token);
  await expectForbidden(page, state.assigned.id, "Unauthorized");
  expect((await repository("inspect", state.assigned.id)).comments).toHaveLength(1);
});
