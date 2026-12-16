import { expect, test } from "@playwright/test";
import { createUser, fillUser, login, repository, search, state } from "./helpers";

test.beforeEach(async ({ page }) => {
  await login(page, (await state()).adminToken);
});

test("real API paginates at least 105 persisted users and reaches account 104 (AC-01.01)", async ({
  page,
}) => {
  await page.goto("/users");
  const total = Number(
    (await page.locator(".pagination > span").textContent())?.match(/of (\d+) records/)?.[1],
  );
  expect(total).toBeGreaterThanOrEqual(105);
  await page.getByLabel("Sort by", { exact: true }).selectOption("username");
  await page.getByLabel("Order", { exact: true }).selectOption("asc");
  await page.getByRole("button", { name: "Apply Filter", exact: true }).click();
  const fixturePage = 15;
  await page.getByRole("button", { name: `Page ${Math.ceil(total / 7)}`, exact: true }).click();
  await expect(
    page.getByRole("button", { name: `Page ${fixturePage}`, exact: true }),
  ).toBeVisible();
  await page.getByRole("button", { name: `Page ${fixturePage}`, exact: true }).click();
  await expect(page.locator(".pagination > span")).toContainText(
    `Showing 99-105 of ${total} records`,
  );
  await search(page, "fixture104@example.test");
  await expect(page.getByRole("row").filter({ hasText: "fixture104@example.test" })).toBeVisible();
  await expect(page.locator(".pagination > span")).toContainText("Showing 1-1 of 1 records");
  await page.screenshot({
    path: "../../docs/evidence/FE-S1-01-live-pagination.png",
    fullPage: true,
  });
});

test("create, reload, edit and delete persist through real Users routes with audit and revocation (AC-01.02-03, AC-01.05-06, AC-01.08-09, AC-01.13)", async ({
  page,
}) => {
  await page.goto("/users");
  const username = "live_crud";
  const created = await createUser(page, username);
  expect(created.id).toMatch(/^[0-9a-f-]{36}$/);
  expect(created.role.name).toBe("User");
  const inserted = JSON.parse(await repository("inspect", created.id));
  expect(inserted).toMatchObject({
    username,
    passwordValid: true,
    role: "User",
    division: "Business Analyst",
    deleted_at: null,
  });
  expect(inserted.audits).toContain("user.created");
  await page.reload();
  await search(page, username);
  const row = page.getByRole("row").filter({ hasText: `${username}@example.test` });
  await expect(row).toContainText(created.id);
  const read = await page.request.get(`/api/v1/users/${created.id}`);
  expect(read.status()).toBe(200);
  expect((await read.json()).data.division.id).toBe(created.division.id);
  await repository("session", created.id);
  expect(JSON.parse(await repository("inspect", created.id)).sessionCount).toBe(1);
  await row.getByRole("button", { name: "Update", exact: true }).click();
  const division = page.getByRole("dialog").getByLabel("Division", { exact: true });
  await expect(division).toHaveValue(created.division.id);
  await expect(page.getByLabel("Password", { exact: true })).toHaveCount(0);
  await page.getByLabel("Name", { exact: true }).fill("Persisted User Edit");
  await division.selectOption({ label: "Infrastructure" });
  await page.getByLabel("Role", { exact: true }).selectOption({ label: "Agent" });
  const patch = page.waitForResponse(
    (r) => r.url().includes(created.id) && r.request().method() === "PATCH",
  );
  await page.getByRole("dialog").getByRole("button", { name: "Update", exact: true }).click();
  expect((await patch).status()).toBe(200);
  await expect(page.getByRole("status")).toHaveText("User was Updated");
  const updated = JSON.parse(await repository("inspect", created.id));
  expect(updated).toMatchObject({
    name: "Persisted User Edit",
    role: "Agent",
    division: "Infrastructure",
    sessionCount: 0,
  });
  expect(updated.audits).toContain("user.updated");
  await page.reload();
  await search(page, username);
  await expect(row).toContainText("Persisted User Edit");
  await expect(row).toContainText("Infrastructure");
  await page.screenshot({ path: "../../docs/evidence/FE-S1-01-live-edit.png", fullPage: true });
  await repository("session", created.id);
  await row.getByRole("button", { name: "Delete", exact: true }).click();
  await expect(page.getByRole("dialog").getByRole("heading")).toContainText("Persisted User Edit");
  const deleted = page.waitForResponse(
    (r) => r.url().includes(created.id) && r.request().method() === "DELETE",
  );
  await page.getByRole("dialog").getByRole("button", { name: "Delete", exact: true }).click();
  expect((await deleted).status()).toBe(204);
  await expect(row).toHaveCount(0);
  const archived = JSON.parse(await repository("inspect", created.id));
  expect(archived.deleted_at).not.toBeNull();
  expect(archived.is_active).toBe(false);
  expect(archived.sessionCount).toBe(0);
  expect(archived.audits).toContain("user.deleted");
  expect((await page.request.get(`/api/v1/users/${created.id}`)).status()).toBe(404);
  await page.reload();
  await search(page, username);
  await expect(page.locator("tbody tr")).toHaveCount(0);
  const explicit = await createUser(page, "live_explicit", "Head of Division");
  expect(explicit.role.name).toBe("Head of Division");
  expect(JSON.parse(await repository("inspect", explicit.id)).role).toBe("Head of Division");
  expect(
    (
      await page.request.delete(`/api/v1/users/${explicit.id}`, {
        headers: { origin: "http://127.0.0.1:6174" },
      })
    ).status(),
  ).toBe(204);
});

test("required fields and cancel paths avoid writes; real duplicate errors clear only their field (AC-01.04, AC-01.07, AC-01.10-11, AC-01.15-16)", async ({
  page,
}) => {
  await page.goto("/users");
  let writes = 0;
  page.on("request", (request) => {
    if (request.url().includes("/api/v1/users") && request.method() !== "GET") writes++;
  });
  await page.getByRole("button", { name: "Add User", exact: true }).click();
  await page.getByRole("button", { name: "Create", exact: true }).click();
  await expect(page.getByText("Username is Required", { exact: true })).toBeVisible();
  await page.getByRole("dialog").getByRole("button", { name: "Cancel", exact: true }).click();
  await search(page, "fixture003");
  const row = page.getByRole("row").filter({ hasText: "fixture003@example.test" });
  await row.getByRole("button", { name: "Update", exact: true }).click();
  await page.getByLabel("Name", { exact: true }).fill("Cancelled Edit");
  await page.getByRole("dialog").getByRole("button", { name: "Cancel", exact: true }).click();
  await row.getByRole("button", { name: "Delete", exact: true }).click();
  await page.getByRole("dialog").getByRole("button", { name: "Cancel", exact: true }).click();
  expect(writes).toBe(0);
  await expect(row).toContainText("Fixture 003");
  await page.getByRole("button", { name: "Add User", exact: true }).click();
  await fillUser(page, "fixture003", "fresh@example.test");
  await page.getByRole("button", { name: "Create", exact: true }).click();
  await expect(page.getByRole("alert")).toHaveText("Username was already existed");
  await expect(page.getByLabel("Username", { exact: true })).toHaveValue("");
  await expect(page.getByLabel("Email", { exact: true })).toHaveValue("fresh@example.test");
  await page.getByLabel("Username", { exact: true }).fill("freshuser");
  await page.getByLabel("Email", { exact: true }).fill("fixture003@example.test");
  await page.getByRole("button", { name: "Create", exact: true }).click();
  await expect(page.getByRole("alert")).toHaveText("Email was already existed");
  await expect(page.getByLabel("Email", { exact: true })).toHaveValue("");
  await expect(page.getByLabel("Username", { exact: true })).toHaveValue("freshuser");
});

test("real backend rejects self deletion and both ticket creator/assignee deletion links (AC-01.12, AC-01.14)", async ({
  page,
}) => {
  await page.goto("/users");
  const live = await state();
  await search(page, live.adminEmail);
  await expect(
    page
      .getByRole("row")
      .filter({ hasText: live.adminEmail })
      .getByRole("button", { name: "Delete", exact: true }),
  ).toBeDisabled();
  const own = await page.request.delete(`/api/v1/users/${live.adminId}`, {
    headers: { origin: "http://127.0.0.1:6174" },
  });
  expect(own.status()).toBe(409);
  expect((await own.json()).error.code).toBe("SELF_DELETE_FORBIDDEN");
  for (const username of ["fixture001", "fixture002"]) {
    await search(page, username);
    const row = page.getByRole("row").filter({ hasText: `${username}@example.test` });
    await row.getByRole("button", { name: "Delete", exact: true }).click();
    await page.getByRole("dialog").getByRole("button", { name: "Delete", exact: true }).click();
    await expect(page.getByRole("alert")).toHaveText(
      "Pengguna tidak dapat dihapus karena masih terkait dengan tiket.",
    );
    await page.getByRole("dialog").getByRole("button", { name: "Cancel", exact: true }).click();
    await expect(row).toBeVisible();
  }
});

test("persisted User session is denied by both UI and real Users permission middleware (AC-01.01)", async ({
  page,
}) => {
  await login(page, (await state()).userToken);
  await page.goto("/users");
  await expect(page.getByRole("alert")).toHaveText("Anda tidak memiliki akses.");
  const denied = await page.request.get("/api/v1/users");
  expect(denied.status()).toBe(403);
  expect((await denied.json()).error.code).toBe("FORBIDDEN");
  await page.context().clearCookies();
  expect((await page.request.get("/api/v1/users")).status()).toBe(401);
});
