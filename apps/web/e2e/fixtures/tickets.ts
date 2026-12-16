import type { Page, Route } from "@playwright/test";
import type { TicketRow } from "../../src/features/ticket-create/api";
import { initialTicketFixtures } from "./ticket-data";

type State = { tickets: TicketRow[] };
function matches(ticket: TicketRow, url: URL): boolean {
  const query = url.searchParams;
  const term = (query.get("q") ?? "").toLowerCase();
  if (!`${ticket.code} ${ticket.title}`.toLowerCase().includes(term)) return false;
  if (query.get("status") && ticket.status !== query.get("status")) return false;
  return !query.get("categoryId") || ticket.category.id === query.get("categoryId");
}
function list(route: Route, state: State) {
  const url = new URL(route.request().url());
  const page = Math.max(1, Number(url.searchParams.get("page")) || 1);
  const direction = url.searchParams.get("order") === "asc" ? 1 : -1;
  const rows = state.tickets.filter((ticket) => matches(ticket, url));
  rows.sort((a, b) =>
    url.searchParams.get("sort") === "status"
      ? a.status.localeCompare(b.status) * direction
      : (Date.parse(a.createdAt) - Date.parse(b.createdAt)) * direction,
  );
  return route.fulfill({
    json: {
      data: rows.slice((page - 1) * 6, page * 6),
      meta: { page, pageSize: 6, total: rows.length, totalPages: Math.ceil(rows.length / 6) },
    },
  });
}
async function create(route: Route, state: State) {
  const request = route.request();
  const bytes = request.postDataBuffer();
  if (!bytes) throw new Error("Expected multipart ticket request");
  const body = await new Response(new Uint8Array(bytes), {
    headers: { "content-type": request.headers()["content-type"] ?? "" },
  }).formData();
  const category = String(body.get("categoryId"));
  const ticket: TicketRow = {
    id: crypto.randomUUID(),
    code: "TKT-20261208-0001",
    title: String(body.get("title")),
    category: { id: category, name: category },
    status: "Open",
    createdAt: "2026-12-08T08:00:00+07:00",
  };
  state.tickets.unshift(ticket);
  return route.fulfill({ status: 201, json: { data: ticket } });
}
export async function stubTickets(page: Page) {
  const state = { tickets: initialTicketFixtures() };
  const categories = [
    ...new Set([
      "New Email Creation",
      "Project Issue",
      ...state.tickets.map((ticket) => ticket.category.name),
    ]),
  ].map((name) => ({ id: name, name }));
  await page.route("**/api/v1/ticket-options/categories?*", (route) =>
    route.fulfill({ json: { data: categories } }),
  );
  await page.route("**/api/v1/ticket-options/divisions?*", (route) =>
    route.fulfill({ json: { data: [{ id: "it", name: "Infrastructure" }] } }),
  );
  await page.route("**/api/v1/ticket-options/projects?*", (route) =>
    route.fulfill({ json: { data: [{ id: "PRJ-001", name: "JFAST" }] } }),
  );
  await page.route("**/api/v1/tickets**", (route) =>
    route.request().method() === "POST" ? create(route, state) : list(route, state),
  );
}
