import { expect, type Page, test } from "@playwright/test";
import { login, repository, state } from "./helpers";

async function readProject(page: Page, id: string) {
  const response = await page.request.get("/api/v1/projects?pageSize=100");
  expect(response.status()).toBe(200);
  return (await response.json()).data.find((p: { id: string }) => p.id === id);
}
async function create(page: Page, name: string) {
  await page.getByRole("button", { name: "Add Project", exact: true }).click();
  await page.getByLabel("Project Name").fill(name);
  await page.getByLabel("Start Date").fill("2026-02-04");
  const response = page.waitForResponse(
    (r) => new URL(r.url()).pathname === "/api/v1/projects" && r.request().method() === "POST",
  );
  await page.getByRole("button", { name: "Create", exact: true }).click();
  const r = await response;
  expect(r.status()).toBe(201);
  return (await r.json()).data.id as string;
}
test.beforeEach(async ({ page }) => {
  await login(page, (await state()).adminToken);
});
test("real Project CRUD, optional dates, cancellation and validation persist (AC-04.01-07, AC-04.09-11)", async ({
  page,
}) => {
  await page.goto("/projects");
  await page.getByRole("button", { name: "Add Project", exact: true }).click();
  await page.getByRole("button", { name: "Cancel", exact: true }).click();
  const id = await create(page, "Live Project");
  expect((await readProject(page, id)).endDate).toBeNull();
  await page.reload();
  const row = page.getByRole("row").filter({ hasText: "Live Project" });
  await expect(row).toBeVisible();
  await row.getByRole("button", { name: "Update", exact: true }).click();
  await page.getByRole("button", { name: "Cancel", exact: true }).click();
  await row.getByRole("button", { name: "Update", exact: true }).click();
  await page.getByLabel("End Date").fill("2026-01-04");
  await page.getByRole("dialog").getByRole("button", { name: "Update", exact: true }).click();
  await expect(page.getByRole("alert")).toHaveText("Select End Date After Start Date");
  await expect(page.getByLabel("End Date")).toHaveValue("");
  await page.getByLabel("End Date").fill("2026-07-04");
  await page.getByRole("dialog").getByRole("button", { name: "Update", exact: true }).click();
  await expect(page.getByRole("status")).toHaveText("Project was Updated");
  await page.reload();
  await expect(row).toContainText("04/07/2026");
  expect((await readProject(page, id)).endDate).toBe("2026-07-04");
  expect(
    (
      await page.request.patch(`/api/v1/projects/${id}`, {
        headers: { origin: "http://127.0.0.1:6174" },
        data: { endDate: "2026-01-01" },
      })
    ).status(),
  ).toBe(422);
  await row.getByRole("button", { name: "Delete", exact: true }).click();
  await page.getByRole("dialog").getByRole("button", { name: "Cancel", exact: true }).click();
  await expect(row).toBeVisible();
  await row.getByRole("button", { name: "Delete", exact: true }).click();
  await page.getByRole("dialog").getByRole("button", { name: "Delete", exact: true }).click();
  await expect(row).toHaveCount(0);
  await page.reload();
  expect(await readProject(page, id)).toBeUndefined();
});
test("active ticket blocks real deletion and User cannot mutate Projects (AC-04.08, AC-04.12)", async ({
  page,
}) => {
  await page.goto("/projects");
  const id = await create(page, "Linked Project");
  await repository("link-project", id);
  await page.reload();
  const row = page.getByRole("row").filter({ hasText: "Linked Project" });
  await row.getByRole("button", { name: "Delete", exact: true }).click();
  const rejected = page.waitForResponse(
    (r) => r.url().includes(id) && r.request().method() === "DELETE",
  );
  await page.getByRole("dialog").getByRole("button", { name: "Delete", exact: true }).click();
  await expect(page.getByRole("alert")).toBeVisible();
  const denial = await rejected;
  expect(denial.status()).toBe(409);
  expect((await denial.json()).error.code).toBe("PROJECT_HAS_ACTIVE_TICKETS");
  expect(await readProject(page, id)).toMatchObject({ id, name: "Linked Project" });
  await page.screenshot({ path: "../../docs/evidence/FE-S1-04-live.png", fullPage: true });
  await login(page, (await state()).userToken);
  expect(
    (
      await page.request.delete(`/api/v1/projects/${id}`, {
        headers: { origin: "http://127.0.0.1:6174" },
      })
    ).status(),
  ).toBe(403);
});
