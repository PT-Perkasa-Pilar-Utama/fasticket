import type { Page, Route } from "@playwright/test";

export const IN_USE_CATEGORY = "Server Issue";
export const IN_USE_MESSAGE = "Category cannot be deleted because it still has active tickets";
export const CATEGORY_NAMES = [
  "Account Access",
  "Hardware",
  "Software",
  "Network",
  "Email",
  IN_USE_CATEGORY,
  "General Support",
  "Project Issue",
  "New Email Creation",
];

type Row = { id: string; name: string; createdAt: string };
type Calls = { post: number; patch: number; delete: number; bodies: unknown[] };
type State = { rows: Row[]; next: number; calls: Calls };

function seedRows(): Row[] {
  return CATEGORY_NAMES.map((name, index) => ({
    id: `category-${index + 1}`,
    name,
    createdAt: new Date(Date.UTC(2026, 10, 1, 0, 0, CATEGORY_NAMES.length - index)).toISOString(),
  }));
}
function list(route: Route, state: State) {
  const url = new URL(route.request().url());
  const keyword = (url.searchParams.get("q") ?? "").toLowerCase();
  const pageSize = Number(url.searchParams.get("pageSize")) || 100;
  const current = Math.max(1, Number(url.searchParams.get("page")) || 1);
  const matched = state.rows.filter((row) => row.name.toLowerCase().includes(keyword));
  return route.fulfill({
    json: {
      data: matched.slice((current - 1) * pageSize, current * pageSize),
      meta: {
        page: current,
        pageSize,
        total: matched.length,
        totalPages: Math.max(1, Math.ceil(matched.length / pageSize)),
      },
    },
  });
}
function create(route: Route, state: State) {
  const body = route.request().postDataJSON() as { name: string };
  state.calls.post++;
  state.calls.bodies.push(body);
  const row = {
    id: `category-${state.next++}`,
    name: body.name,
    createdAt: new Date().toISOString(),
  };
  state.rows = [row, ...state.rows];
  return route.fulfill({ status: 201, json: { data: row } });
}
function rename(route: Route, state: State, id: string) {
  const body = route.request().postDataJSON() as { name: string };
  state.calls.patch++;
  state.calls.bodies.push(body);
  state.rows = state.rows.map((row) => (row.id === id ? { ...row, name: body.name } : row));
  return route.fulfill({ json: { data: state.rows.find((row) => row.id === id) } });
}
function remove(route: Route, state: State, id: string) {
  state.calls.delete++;
  if (state.rows.find((row) => row.id === id)?.name === IN_USE_CATEGORY)
    return route.fulfill({
      status: 409,
      json: { error: { code: "CATEGORY_HAS_ACTIVE_TICKETS", message: IN_USE_MESSAGE } },
    });
  state.rows = state.rows.filter((row) => row.id !== id);
  return route.fulfill({ status: 204 });
}
function dispatch(route: Route, state: State) {
  const request = route.request();
  const id = new URL(request.url()).pathname.split("/")[4] ?? "";
  const handlers: Record<string, () => Promise<void>> = {
    GET: () => list(route, state),
    POST: () => create(route, state),
    PATCH: () => rename(route, state, id),
    DELETE: () => remove(route, state, id),
  };
  const handler = handlers[request.method()];
  return handler ? handler() : route.continue();
}

export async function stubCategories(page: Page): Promise<Calls> {
  const state: State = {
    rows: seedRows(),
    next: CATEGORY_NAMES.length + 1,
    calls: { post: 0, patch: 0, delete: 0, bodies: [] },
  };
  await page.route(/\/api\/v1\/categories(\/[^/?#]+)?(\?.*)?$/, (route) => dispatch(route, state));
  return state.calls;
}
