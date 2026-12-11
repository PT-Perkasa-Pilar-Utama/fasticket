import { execFile } from "node:child_process";
import { readFile } from "node:fs/promises";
import { promisify } from "node:util";
import { expect, type Page } from "@playwright/test";

const execute = promisify(execFile);
export async function state() {
  return JSON.parse(await readFile("test-results/live-state.json", "utf8")) as {
    adminId: string;
    adminEmail: string;
    adminToken: string;
    userId: string;
    userToken: string;
  };
}
export async function repository(command: string, id: string) {
  const result = await execute("bun", ["e2e/live/repository.ts", command, id], {
    env: process.env,
  });
  return result.stdout.trim();
}
export async function login(page: Page, token: string) {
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
export async function search(page: Page, value: string) {
  await page.getByLabel("Search", { exact: true }).fill(value);
  await page.getByRole("button", { name: "Apply Filter", exact: true }).click();
}
export async function fillUser(page: Page, username: string, email = `${username}@example.test`) {
  await page.getByLabel("Username", { exact: true }).fill(username);
  await page.getByLabel("Email", { exact: true }).fill(email);
  await page.getByLabel("Name", { exact: true }).fill("Live Browser User");
  await page.getByLabel("Password", { exact: true }).fill("Password123!");
  await page.getByLabel("Confirm Password", { exact: true }).fill("Password123!");
  await page
    .getByRole("dialog")
    .getByLabel("Division", { exact: true })
    .selectOption({ label: "Business Analyst" });
}
export async function createUser(page: Page, username: string, role?: string) {
  await page.getByRole("button", { name: "Add User", exact: true }).click();
  await fillUser(page, username);
  if (role) await page.getByLabel("Role", { exact: true }).selectOption({ label: role });
  const response = page.waitForResponse(
    (r) => new URL(r.url()).pathname === "/api/v1/users" && r.request().method() === "POST",
  );
  await page.getByRole("button", { name: "Create", exact: true }).click();
  const created = await response;
  expect(created.status()).toBe(201);
  await expect(page.getByRole("status")).toHaveText("New User Added");
  return (await created.json()).data as {
    id: string;
    role: { name: string };
    division: { id: string; name: string };
  };
}
