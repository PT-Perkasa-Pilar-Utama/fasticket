import { expect, type Page, test } from "@playwright/test";

const SENT = "If the email is registered, a reset link has been sent";

async function stubForgot(page: Page) {
  const bodies: unknown[] = [];
  await page.route("**/api/v1/auth/forgot-password", (route) => {
    bodies.push(route.request().postDataJSON());
    return route.fulfill({ status: 202, json: { data: { message: SENT } } });
  });
  return bodies;
}

async function stubReset(page: Page, valid: boolean) {
  const bodies: unknown[] = [];
  await page.route("**/api/v1/auth/reset-password", (route) => {
    bodies.push(route.request().postDataJSON());
    if (!valid)
      return route.fulfill({
        status: 400,
        json: { error: { code: "INVALID_OR_EXPIRED_TOKEN", message: "Invalid token" } },
      });
    return route.fulfill({ json: { data: { message: "Password Reset Successfully" } } });
  });
  return bodies;
}

const password = (page: Page) => page.locator('input[name="password"]');
const confirmation = (page: Page) => page.locator('input[name="confirmPassword"]');
const submit = (page: Page, name: string) => page.getByRole("button", { name, exact: true });
const heading = (page: Page, name: string) => page.getByRole("heading", { name, exact: true });

test("AC-24.01 opens Forgot Password from Login", async ({ page }) => {
  await page.goto("/login");
  await page.getByRole("link", { name: "Reset password" }).click();
  await expect(page).toHaveURL(/\/forgot-password$/);
  await expect(heading(page, "Forgot Password")).toBeVisible();
});

test("AC-24.04 empty or malformed email sends no request", async ({ page }) => {
  const bodies = await stubForgot(page);
  await page.goto("/forgot-password");
  await submit(page, "Send Reset Link").click();
  await expect(page.getByText("Email is Required", { exact: true })).toBeVisible();
  await page.locator('input[name="email"]').fill("budi@");
  await submit(page, "Send Reset Link").click();
  await expect(page.getByText("Email format is invalid", { exact: true })).toBeVisible();
  expect(bodies).toEqual([]);
});

test("AC-24.02 and AC-24.03 show the same generic message for any email", async ({ page }) => {
  const bodies = await stubForgot(page);
  for (const email of ["budi@example.com", "unknown@example.com"]) {
    await page.goto("/forgot-password");
    await page.locator('input[name="email"]').fill(email);
    await submit(page, "Send Reset Link").click();
    await expect(page.getByText(SENT, { exact: true })).toBeVisible();
  }
  expect(bodies).toEqual([{ email: "budi@example.com" }, { email: "unknown@example.com" }]);
});

test("AC-24.10 and AC-24.11 invalid passwords send no request", async ({ page }) => {
  const bodies = await stubReset(page, true);
  await page.goto("/reset-password?token=abc");
  await submit(page, "Reset Password").click();
  await expect(page.getByText("New Password is Required", { exact: true })).toBeVisible();
  await expect(page.getByText("Confirm New Password is Required", { exact: true })).toBeVisible();
  await password(page).fill("Password123!");
  await confirmation(page).fill("Password123?");
  await submit(page, "Reset Password").click();
  await expect(page.getByText("Password does not match", { exact: true })).toBeVisible();
  expect(bodies).toEqual([]);
});

test("AC-24.05 and AC-24.06 valid link resets the password and returns to Login", async ({
  page,
}) => {
  const bodies = await stubReset(page, true);
  await page.goto("/reset-password?token=abc");
  await expect(heading(page, "Reset Password")).toBeVisible();
  await password(page).fill("Password123!");
  await confirmation(page).fill("Password123!");
  await submit(page, "Reset Password").click();
  await expect(page).toHaveURL(/\/login$/);
  await expect(page.getByText("Password Reset Successfully", { exact: true })).toBeVisible();
  expect(bodies).toEqual([{ token: "abc", newPassword: "Password123!" }]);
});

test("AC-24.09 a missing token shows Link expired", async ({ page }) => {
  await page.goto("/reset-password");
  await expect(heading(page, "Link expired")).toBeVisible();
  await page.getByRole("link", { name: "Request New Link" }).click();
  await expect(page).toHaveURL(/\/forgot-password$/);
});

test("AC-24.09 a rejected token shows Link expired after submit", async ({ page }) => {
  await stubReset(page, false);
  await page.goto("/reset-password?token=old");
  await password(page).fill("Password123!");
  await confirmation(page).fill("Password123!");
  await submit(page, "Reset Password").click();
  await expect(heading(page, "Link expired")).toBeVisible();
});
