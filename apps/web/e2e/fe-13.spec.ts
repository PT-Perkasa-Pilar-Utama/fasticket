import { expect, type Page, type Route, test } from "@playwright/test";

const INFRA = { id: "div-infra", name: "Infrastructure" };
const HR = { id: "div-hr", name: "HR" };
const TICKET_ID = "5c1f0a5e-0000-4000-8000-0000000000a1";

type RoleName = "Admin" | "Head of Division" | "Agent" | "User";
type Assignee = { id: string; name: string; username: string };
type Options = {
  role: RoleName;
  division?: { id: string; name: string };
  status?: string;
  assigneesForbidden?: boolean;
  assignFails?: boolean;
};
type Calls = { assign: unknown[]; assigneesCalls: number; usersCalls: number };
type State = { status: string; assignee: Assignee | null };

const PERMISSIONS: Record<RoleName, string[]> = {
  Admin: ["ticket.read", "ticket.update", "ticket.assign_member"],
  "Head of Division": ["ticket.read", "ticket.update", "ticket.assign_member"],
  Agent: ["ticket.read", "ticket.update"],
  User: ["ticket.read", "ticket.update"],
};

const ASSIGNEE_OPTIONS = [
  { id: "agent-1", name: "Agent One" },
  { id: "agent-2", name: "Agent Two" },
];

function ticketDto(state: State) {
  return {
    id: TICKET_ID,
    code: "TKT-20261209-0001",
    title: "Assign test ticket",
    description: "Fixture description",
    status: state.status,
    priority: "Medium",
    category: { id: "cat-1", name: "Project Issue" },
    project: null,
    destinationDivision: INFRA,
    createdBy: { id: "creator", name: "Creator", username: "creator" },
    assignee: state.assignee,
    createdAt: "2026-12-09T01:00:00.000Z",
    updatedAt: "2026-12-09T01:00:00.000Z",
    attachmentCount: 0,
    commentCount: 0,
  };
}

function assignees(route: Route, options: Options, calls: Calls) {
  calls.assigneesCalls += 1;
  if (options.assigneesForbidden) {
    return route.fulfill({
      status: 403,
      json: { error: { code: "FORBIDDEN", message: "Anda tidak memiliki izin." } },
    });
  }
  return route.fulfill({ json: { data: ASSIGNEE_OPTIONS } });
}

function ticket(route: Route, state: State, options: Options, calls: Calls) {
  if (route.request().method() === "GET")
    return route.fulfill({ json: { data: ticketDto(state) } });
  const body = route.request().postDataJSON() as { assigneeId: string };
  calls.assign.push(body);
  if (options.assignFails) {
    return route.fulfill({
      status: 422,
      json: {
        error: { code: "VALIDATION_ERROR", message: "Agent tidak ditemukan pada divisi tujuan." },
      },
    });
  }
  const agent = ASSIGNEE_OPTIONS.find((row) => row.id === body.assigneeId);
  state.status = "In Progress";
  state.assignee = agent ? { id: agent.id, name: agent.name, username: agent.id } : null;
  return route.fulfill({ json: { data: ticketDto(state) } });
}

async function stub(page: Page, options: Options) {
  const state: State = { status: options.status ?? "Acknowledged", assignee: null };
  const calls: Calls = { assign: [], assigneesCalls: 0, usersCalls: 0 };
  const actor = {
    id: `${options.role}-actor`,
    username: "actor",
    name: `${options.role} Test`,
    role: { id: options.role.toLowerCase(), name: options.role },
    division: options.division ?? INFRA,
    permissions: PERMISSIONS[options.role],
  };
  await page.route("**/api/v1/auth/me", (route) => route.fulfill({ json: { data: actor } }));
  await page.route("**/api/v1/notifications**", (route) => route.fulfill({ json: { data: [] } }));
  await page.route(/\/api\/v1\/users(\?.*)?$/, (route) => {
    calls.usersCalls += 1;
    return route.fulfill({
      status: 403,
      json: { error: { code: "FORBIDDEN", message: "Anda tidak memiliki izin." } },
    });
  });
  await page.route(new RegExp(`/api/v1/tickets/${TICKET_ID}(/assign)?$`), (route) =>
    ticket(route, state, options, calls),
  );
  await page.route(new RegExp(`/api/v1/tickets/${TICKET_ID}/assignees$`), (route) =>
    assignees(route, options, calls),
  );
  return calls;
}

const select = (page: Page) => page.getByLabel("Assign Member", { exact: true });
const submit = (page: Page) => page.getByRole("button", { name: "Assign Member", exact: true });
const heading = (page: Page) => page.getByRole("heading", { name: "Assign Member", exact: true });
const statusToast = (page: Page) => page.locator(".assign-panel").getByRole("status");

test("AC-13.01 the destination Head of Division picks an active Agent of the division without user.read", async ({
  page,
}) => {
  const calls = await stub(page, { role: "Head of Division" });
  await page.goto(`/tickets/${TICKET_ID}`);
  await expect(heading(page)).toBeVisible();
  await expect(select(page).locator("option")).toHaveText([
    "Select member",
    "Agent One",
    "Agent Two",
  ]);
  expect(calls.assigneesCalls).toBe(1);
  expect(calls.usersCalls).toBe(0);
  await expect(submit(page)).toBeDisabled();
  await select(page).selectOption({ label: "Agent One" });
  await submit(page).click();
  await expect(statusToast(page)).toHaveText(/^Agent One has been Assigned to \S+$/);
  expect(calls.assign).toEqual([{ assigneeId: "agent-1" }]);
});

test("AC-13.02 the ticket moves to In Progress after the assignment", async ({ page }) => {
  await stub(page, { role: "Head of Division" });
  await page.goto(`/tickets/${TICKET_ID}`);
  await expect(page.locator(".detail-status")).toHaveText("Acknowledged");
  await select(page).selectOption({ label: "Agent Two" });
  await submit(page).click();
  await expect(page.locator(".detail-status")).toHaveText("In Progress");
  await expect(select(page)).toHaveValue("agent-2");
  await expect(submit(page)).toBeDisabled();
});

test("AC-13.01 Admin can assign a member", async ({ page }) => {
  const calls = await stub(page, { role: "Admin" });
  await page.goto(`/tickets/${TICKET_ID}`);
  await select(page).selectOption({ label: "Agent One" });
  await submit(page).click();
  await expect(statusToast(page)).toHaveText(/^Agent One has been Assigned to \S+$/);
  expect(calls.assign).toEqual([{ assigneeId: "agent-1" }]);
});

for (const [role, division] of [
  ["Agent", INFRA],
  ["User", INFRA],
  ["Head of Division", HR],
] as const) {
  test(`AC-13.01 ${role} of ${division.name} does not get the assignment panel`, async ({
    page,
  }) => {
    const calls = await stub(page, { role, division });
    await page.goto(`/tickets/${TICKET_ID}`);
    await expect(page.getByRole("heading", { name: "Assign test ticket" })).toBeVisible();
    await expect(heading(page)).toHaveCount(0);
    expect(calls.assigneesCalls).toBe(0);
  });
}

for (const status of ["Open", "Pending", "Fixed", "Done"]) {
  test(`AC-13.02 a ${status} ticket cannot be assigned`, async ({ page }) => {
    await stub(page, { role: "Admin", status });
    await page.goto(`/tickets/${TICKET_ID}`);
    await expect(select(page)).toBeDisabled();
    await expect(submit(page)).toBeDisabled();
  });
}

test("AC-13.01 shows the server refusal and keeps the status", async ({ page }) => {
  await stub(page, { role: "Head of Division", assignFails: true });
  await page.goto(`/tickets/${TICKET_ID}`);
  await select(page).selectOption({ label: "Agent One" });
  await submit(page).click();
  await expect(page.getByRole("alert")).toHaveText("Agent tidak ditemukan pada divisi tujuan.");
  await expect(page.locator(".detail-status")).toHaveText("Acknowledged");
});

test("AC-13.01 explains when the member list cannot be loaded", async ({ page }) => {
  await stub(page, { role: "Head of Division", assigneesForbidden: true });
  await page.goto(`/tickets/${TICKET_ID}`);
  await expect(page.getByRole("alert")).toHaveText("Daftar member gagal dimuat.");
  await expect(submit(page)).toBeDisabled();
});
