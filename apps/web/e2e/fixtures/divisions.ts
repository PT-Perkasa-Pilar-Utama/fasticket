import type { Page, Route } from "@playwright/test";
import type { Division } from "../../src/features/divisions/api";

export const IN_USE_DIVISION = "Infrastructure";
export const IN_USE_MESSAGE = "Failed to Delete Division";

export interface DivisionCalls {
  post: number;
  patch: number;
  delete: number;
  bodies: { name: string }[];
}

type State = { rows: Division[]; calls: DivisionCalls };

const NAMES = [
  "HR",
  "Infrastructure",
  "Engineer",
  "Marketing",
  "Business Analyst",
  "Project Management",
];

function list(route: Route, state: State, url: URL) {
  const page = Number(url.searchParams.get("page") ?? 1);
  const pageSize = Number(url.searchParams.get("pageSize") ?? 20);
  const start = (page - 1) * pageSize;
  return route.fulfill({
    json: {
      data: state.rows.slice(start, start + pageSize),
      meta: {
        page,
        pageSize,
        total: state.rows.length,
        totalPages: Math.max(1, Math.ceil(state.rows.length / pageSize)),
      },
    },
  });
}
function create(route: Route, state: State) {
  const body = route.request().postDataJSON() as { name: string };
  state.calls.post += 1;
  state.calls.bodies.push(body);
  const created = { id: crypto.randomUUID(), name: body.name };
  state.rows = [created, ...state.rows];
  return route.fulfill({ status: 201, json: { data: created } });
}
function rename(route: Route, state: State, target: Division) {
  const body = route.request().postDataJSON() as { name: string };
  state.calls.patch += 1;
  state.calls.bodies.push(body);
  target.name = body.name;
  return route.fulfill({ json: { data: target } });
}
function remove(route: Route, state: State, target: Division) {
  state.calls.delete += 1;
  if (target.name === IN_USE_DIVISION) {
    return route.fulfill({
      status: 409,
      json: { error: { code: "DIVISION_IN_USE", message: IN_USE_MESSAGE } },
    });
  }
  state.rows = state.rows.filter((row) => row.id !== target.id);
  return route.fulfill({ status: 204 });
}
function change(route: Route, state: State, id: string | undefined) {
  const target = state.rows.find((row) => row.id === id);
  if (!target) {
    return route.fulfill({
      status: 404,
      json: { error: { code: "NOT_FOUND", message: "Divisi tidak ditemukan." } },
    });
  }
  return route.request().method() === "PATCH"
    ? rename(route, state, target)
    : remove(route, state, target);
}
function handle(route: Route, state: State) {
  const url = new URL(route.request().url());
  const method = route.request().method();
  if (method === "GET") return list(route, state, url);
  if (method === "POST") return create(route, state);
  return change(route, state, url.pathname.split("/")[4]);
}

export async function stubDivisions(page: Page): Promise<DivisionCalls> {
  const state: State = {
    rows: NAMES.map((name, index) => ({ id: `DIV-00${index + 1}`, name })),
    calls: { post: 0, patch: 0, delete: 0, bodies: [] },
  };
  await page.route(/\/api\/v1\/divisions(\/[^/?]+)?(\?.*)?$/, (route) => handle(route, state));
  return state.calls;
}
