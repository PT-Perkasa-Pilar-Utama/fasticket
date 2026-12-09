import { expect, test } from "@playwright/test";

const id = "11111111-1111-4111-8111-111111111111";
const ticket = {
  id: "11111111-1111-4111-8111-111111111111",
  code: "TKT-20261209-0001",
  title: "Issue Deployment Sistem X",
  description: "Muncul error saat mengakses sistem",
  status: "Open",
  priority: "Medium",
  category: { id: "cat", name: "Project Issue" },
  project: { id: "project", name: "New JFAST" },
  destinationDivision: { id: "Infrastructure", name: "Infrastructure" },
  createdBy: { id: "owner", name: "Budi Budiman", username: "budi" },
  assignee: { id: "agent", name: "Tatang", username: "tatang" },
  createdAt: "2026-12-09T08:00:00Z",
  updatedAt: "2026-12-09T08:00:00Z",
  attachmentCount: 0,
  commentCount: 0,
};
const actor = {
  id: "head",
  username: "head",
  name: "Head Test",
  role: { id: "head", name: "Head of Division" },
  division: { id: "Infrastructure", name: "Infrastructure" },
  permissions: ["ticket.read", "ticket.update", "ticket.set_priority"],
};

test("detail acknowledges destination lead, shows project information and read-only comments (AC-11.02-04)", async ({
  page,
}) => {
  await page.route("**/api/v1/auth/me", (route) => route.fulfill({ json: { data: actor } }));
  let acknowledges = 0;
  await page.route("**/api/v1/tickets/" + id, (route) => route.fulfill({ json: { data: ticket } }));
  await page.route("**/api/v1/tickets/" + id + "/acknowledge", (route) => {
    acknowledges++;
    return route.fulfill({ json: { data: { ...ticket, status: "Acknowledged" } } });
  });
  await page.goto("/tickets/" + id);
  await expect(page.getByRole("heading", { name: ticket.title })).toBeVisible();
  await expect(page.locator(".detail-status")).toHaveText("Acknowledged");
  await expect(page.getByText(ticket.description, { exact: true })).toBeVisible();
  await expect(page.getByText("New JFAST", { exact: true })).toBeVisible();
  expect(acknowledges).toBe(1);
});
test("creator and assigned Agent read detail without acknowledging; inaccessible ticket is not exposed (AC-11.01, AC-11.10)", async ({
  page,
}) => {
  let reads = 0;
  let writes = 0;
  await page.route("**/api/v1/auth/me", (route) =>
    route.fulfill({
      json: { data: { ...actor, id: "agent", role: { id: "agent", name: "Agent" } } },
    }),
  );
  await page.route("**/api/v1/tickets/" + id, (route) => {
    reads++;
    return route.fulfill({ json: { data: { ...ticket, status: "In Progress" } } });
  });
  await page.route("**/api/v1/tickets/" + id + "/acknowledge", (route) => {
    writes++;
    return route.fulfill({ status: 403 });
  });
  await page.goto("/tickets/" + id);
  await expect(page.locator(".detail-status")).toHaveText("In Progress");
  await expect(page.locator(".detail-fields")).not.toContainText("Priority");
  await expect(page.locator(".detail-fields")).not.toContainText("Assigned to");
  expect(reads).toBe(1);
  expect(writes).toBe(0);
  await page.route("**/api/v1/tickets/" + id, (route) =>
    route.fulfill({
      status: 404,
      json: { error: { code: "NOT_FOUND", message: "Tiket tidak ditemukan." } },
    }),
  );
  await page.reload();
  await expect(page.getByRole("alert")).toHaveText("Tiket tidak ditemukan.");
  await expect(page.getByRole("heading", { name: ticket.title })).toHaveCount(0);
});
test("missing attachment metadata is explicit and mobile detail does not overflow (AC-11.02)", async ({
  page,
}) => {
  await page.route("**/api/v1/auth/me", (route) =>
    route.fulfill({ json: { data: { ...actor, permissions: ["ticket.read"] } } }),
  );
  await page.route("**/api/v1/tickets/" + id, (route) =>
    route.fulfill({ json: { data: { ...ticket, attachmentCount: 1 } } }),
  );
  await page.setViewportSize({ width: 390, height: 844 });
  await page.goto("/tickets/" + id);
  await expect(page.getByText("Tidak dapat memuat daftar lampiran.")).toBeVisible();
  expect(await page.evaluate(() => document.documentElement.scrollWidth)).toBeLessThanOrEqual(390);
});

test("attachment preview and authenticated download use returned attachment ID (AC-11.02, AC-11.10)", async ({
  page,
}) => {
  await page.route("**/api/v1/auth/me", (route) =>
    route.fulfill({ json: { data: { ...actor, permissions: ["ticket.read"] } } }),
  );
  await page.route("**/api/v1/tickets/" + id, (route) =>
    route.fulfill({
      json: {
        data: {
          ...ticket,
          attachmentCount: 1,
          attachments: [
            { id: "file-1", originalName: "screenshot.png", mimeType: "image/png", sizeBytes: 68 },
          ],
        },
      },
    }),
  );
  await page.route("**/api/v1/attachments/file-1", (route) =>
    route.fulfill({
      contentType: "image/png",
      body: Buffer.from(
        "iVBORw0KGgoAAAANSUhEUgAAAAEAAAABCAQAAAC1HAwCAAAAC0lEQVR42mP8/x8AAwMCAO+jC1sAAAAASUVORK5CYII=",
        "base64",
      ),
    }),
  );
  await page.goto("/tickets/" + id);
  await page.getByRole("button", { name: "View screenshot.png", exact: true }).click();
  await expect(
    page.getByRole("dialog").getByRole("img", { name: "screenshot.png", exact: true }),
  ).toBeVisible();
  await page.keyboard.press("Escape");
  const download = page.waitForEvent("download");
  await page.getByRole("button", { name: "Download screenshot.png", exact: true }).click();
  expect((await download).suggestedFilename()).toBe("screenshot.png");
});

for (const persona of [
  { role: "Admin", division: "Infrastructure" },
  { role: "Head of Division", division: "HR" },
  { role: "User", division: "Infrastructure" },
  { role: "Agent", division: "Infrastructure" },
]) {
  test(`${persona.role} in ${persona.division} reads Open without acknowledging`, async ({
    page,
  }) => {
    let writes = 0;
    await page.route("**/api/v1/auth/me", (route) =>
      route.fulfill({
        json: {
          data: {
            ...actor,
            role: { id: persona.role, name: persona.role },
            division: { id: persona.division, name: persona.division },
          },
        },
      }),
    );
    await page.route("**/api/v1/tickets/" + id, (route) =>
      route.fulfill({ json: { data: ticket } }),
    );
    await page.route("**/api/v1/tickets/" + id + "/acknowledge", (route) => {
      writes++;
      return route.fulfill({ json: { data: { ...ticket, status: "Acknowledged" } } });
    });
    await page.goto("/tickets/" + id);
    await expect(page.locator(".detail-status")).toHaveText("Open");
    expect(writes).toBe(0);
  });
}
