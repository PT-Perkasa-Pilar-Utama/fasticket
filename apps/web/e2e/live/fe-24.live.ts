import { execFile } from "node:child_process";
import { promisify } from "node:util";
import { expect, type Page, test } from "@playwright/test";

const execute = promisify(execFile);
const SENT = "If the email is registered, a reset link has been sent";
const NEW_PASSWORD = "NewPassword123!";

async function repository(...args: string[]) {
  const output = await execute("bun", ["e2e/live/fe-24.repository.ts", ...args], {
    env: process.env,
  });
  return JSON.parse(output.stdout);
}
async function requestLink(page: Page, email: string) {
  await page.goto("/forgot-password");
  await page.locator('input[name="email"]').fill(email);
  await page.getByRole("button", { name: "Send Reset Link", exact: true }).click();
  await expect(page.getByText(SENT, { exact: true })).toBeVisible();
}
async function reset(page: Page, token: string) {
  await page.goto(`/reset-password?token=${token}`);
  await page.locator('input[name="password"]').fill(NEW_PASSWORD);
  await page.locator('input[name="confirmPassword"]').fill(NEW_PASSWORD);
  await page.getByRole("button", { name: "Reset Password", exact: true }).click();
}
async function login(page: Page, username: string, password: string) {
  await page.locator('input[name="username"]').fill(username);
  await page.locator('input[name="password"]').fill(password);
  await page.getByRole("button", { name: "Log In", exact: true }).click();
}

test("real password reset (AC-24.02, AC-24.03, AC-24.05 to AC-24.09)", async ({ page }) => {
  const user = await repository("setup");

  await requestLink(page, user.email);
  const requested = await repository("inspect", user.id);
  expect(requested.tokens).toBe(1);
  expect(requested.actions).toContain("auth.password_reset_requested");
  await requestLink(page, `unknown-${user.email}`);

  const valid = await repository("token", user.id);
  await reset(page, valid.token);
  await expect(page).toHaveURL(/\/login$/);
  await expect(page.getByText("Password Reset Successfully", { exact: true })).toBeVisible();
  await page.screenshot({ path: "../../docs/evidence/FE-S1-24-live.png", fullPage: true });

  await login(page, user.username, user.password);
  await expect(page.getByText("Incorrect Username or Password", { exact: true })).toBeVisible();
  await login(page, user.username, NEW_PASSWORD);
  await expect(page).not.toHaveURL(/\/login/);
  expect((await repository("inspect", user.id)).actions).toContain("auth.password_reset_completed");

  const expired = await repository("token", user.id, "expired");
  for (const token of [valid.token, expired.token]) {
    await reset(page, token);
    await expect(page.getByRole("heading", { name: "Link expired", exact: true })).toBeVisible();
  }
});
