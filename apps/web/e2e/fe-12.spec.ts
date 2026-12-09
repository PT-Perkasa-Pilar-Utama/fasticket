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

test("destination lead sees server Medium default and persists High only after Setup Priority (AC-12.01-02)", async ({
  page,
}) => {
  let stored = { ...ticket };
  let posted = 0;
  await page.route("**/api/v1/auth/me", (route) => route.fulfill({ json: { data: actor } }));
  await page.route("**/api/v1/tickets/" + id, (route) => route.fulfill({ json: { data: stored } }));
  await page.route("**/api/v1/tickets/" + id + "/priority", (route) => {
    posted++;
    stored = { ...stored, priority: route.request().postDataJSON().priority };
    return route.fulfill({ json: { data: stored } });
  });
  await page.goto("/tickets/" + id + "/priority");
  await expect(page.getByLabel("Priority", { exact: true })).toHaveValue("Medium");
  await page.getByLabel("Priority", { exact: true }).selectOption("High");
  expect(posted).toBe(0);
  await page.getByRole("button", { name: "Setup Priority" }).click();
  await expect(page.locator(".priority-panel").getByRole("status")).toHaveText(
    "Priority was Updated",
  );
  expect(posted).toBe(1);
  expect(stored.priority).toBe("High");
});
test("Agent and another division cannot edit priority; Done is disabled (AC-12.01)", async ({
  page,
}) => {
  await page.route("**/api/v1/auth/me", (route) =>
    route.fulfill({ json: { data: { ...actor, role: { id: "agent", name: "Agent" } } } }),
  );
  await page.route("**/api/v1/tickets/" + id, (route) => route.fulfill({ json: { data: ticket } }));
  await page.goto("/tickets/" + id + "/priority");
  await expect(page.getByRole("button", { name: "Setup Priority" })).toHaveCount(0);
  await expect(page.getByText("Medium", { exact: true })).toBeVisible();
  await page.route("**/api/v1/auth/me", (route) =>
    route.fulfill({ json: { data: { ...actor, division: { id: "HR", name: "HR" } } } }),
  );
  await page.reload();
  await expect(page.getByRole("button", { name: "Setup Priority" })).toHaveCount(0);
  await page.route("**/api/v1/auth/me", (route) => route.fulfill({ json: { data: actor } }));
  await page.route("**/api/v1/tickets/" + id, (route) =>
    route.fulfill({ json: { data: { ...ticket, status: "Done" } } }),
  );
  await page.reload();
  await expect(page.getByRole("button", { name: "Setup Priority" })).toBeDisabled();
});
test("failed priority update preserves selection and shows service error (AC-12.01)", async ({
  page,
}) => {
  await page.route("**/api/v1/auth/me", (route) => route.fulfill({ json: { data: actor } }));
  await page.route("**/api/v1/tickets/" + id, (route) => route.fulfill({ json: { data: ticket } }));
  await page.route("**/api/v1/tickets/" + id + "/priority", (route) =>
    route.fulfill({
      status: 403,
      json: { error: { code: "FORBIDDEN", message: "Anda tidak memiliki akses." } },
    }),
  );
  await page.goto("/tickets/" + id + "/priority");
  await page.getByLabel("Priority", { exact: true }).selectOption("Urgent");
  await page.getByRole("button", { name: "Setup Priority" }).click();
  await expect(page.getByRole("alert")).toHaveText("Anda tidak memiliki akses.");
  await expect(page.getByLabel("Priority", { exact: true })).toHaveValue("Urgent");
});

for (const role of ["Admin", "Head of Division"]) {
  test(`embedded ${role} preserves unsaved choice across detail refetch and saves full ticket`, async ({
    page,
  }) => {
    let stored = { ...ticket, status: "Acknowledged" };
    let reads = 0;
    await page.route("**/api/v1/auth/me", (route) =>
      route.fulfill({ json: { data: { ...actor, role: { id: role, name: role } } } }),
    );
    await page.route("**/api/v1/tickets/" + id, (route) => {
      reads++;
      return route.fulfill({ json: { data: stored } });
    });
    await page.route("**/api/v1/tickets/" + id + "/priority", (route) => {
      stored = { ...stored, priority: route.request().postDataJSON().priority };
      return route.fulfill({ json: { data: stored } });
    });
    await page.goto("/tickets/" + id);
    await expect(page.getByRole("heading", { name: "Ticket Priority", exact: true })).toBeVisible();
    await page.getByLabel("Priority", { exact: true }).selectOption("Urgent");
    const previous = reads;
    stored = { ...stored, priority: "Low" };
    await page.evaluate(() => {
      Object.defineProperty(document, "visibilityState", { configurable: true, value: "hidden" });
      window.dispatchEvent(new Event("visibilitychange"));
    });
    await page.evaluate(() => {
      Object.defineProperty(document, "visibilityState", { configurable: true, value: "visible" });
      window.dispatchEvent(new Event("visibilitychange"));
    });
    await expect.poll(() => reads).toBeGreaterThan(previous);
    await expect(page.getByLabel("Priority", { exact: true })).toHaveValue("Urgent");
    await page.getByRole("button", { name: "Setup Priority", exact: true }).click();
    await expect(page.locator(".priority-panel").getByRole("status")).toHaveText(
      "Priority was Updated",
    );
    expect(stored.priority).toBe("Urgent");
    await expect(page.getByRole("heading", { name: ticket.title, exact: true })).toBeVisible();
    await expect(page.getByText(ticket.description, { exact: true })).toBeVisible();
    await expect(page.getByLabel("Priority", { exact: true })).toHaveValue("Urgent");
  });
}

for (const role of ["User", "Agent"]) {
  test(`embedded ${role} has no priority editing controls`, async ({ page }) => {
    await page.route("**/api/v1/auth/me", (route) =>
      route.fulfill({ json: { data: { ...actor, role: { id: role, name: role } } } }),
    );
    await page.route("**/api/v1/tickets/" + id, (route) =>
      route.fulfill({ json: { data: ticket } }),
    );
    await page.goto("/tickets/" + id);
    await expect(page.getByRole("heading", { name: ticket.title, exact: true })).toBeVisible();
    await expect(page.getByRole("button", { name: "Setup Priority", exact: true })).toHaveCount(0);
    await expect(page.getByRole("combobox")).toHaveCount(0);
  });
}
