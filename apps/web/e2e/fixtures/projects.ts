import type { Page, Route } from "@playwright/test";
import type { Input, Project } from "../../src/features/projects/api";

type State = { projects: Project[] };
function handle(route: Route, state: State) {
  const method = route.request().method();
  const id = new URL(route.request().url()).pathname.split("/").at(-1) ?? "";
  if (method === "GET") return route.fulfill({ json: { data: state.projects } });
  if (method === "DELETE") {
    if (id === "PRJ-002")
      return route.fulfill({
        status: 422,
        json: {
          error: { code: "ACTIVE_TICKETS", message: "This Project still has Active Ticket" },
        },
      });
    state.projects = state.projects.filter((project) => project.id !== id);
    return route.fulfill({ status: 204 });
  }
  const input: Input = route.request().postDataJSON();
  const project = { ...input, id: method === "POST" ? crypto.randomUUID() : id };
  state.projects = [...state.projects.filter((item) => item.id !== project.id), project];
  return route.fulfill({ status: method === "POST" ? 201 : 200, json: { data: project } });
}
export async function stubProjects(page: Page) {
  const state: State = {
    projects: [
      { id: "PRJ-001", name: "JFAST", startDate: "2026-02-04", endDate: "2026-07-04" },
      { id: "PRJ-002", name: "Catalog App", startDate: "2026-02-04", endDate: null },
    ],
  };
  await page.route("**/api/v1/projects**", (route) => handle(route, state));
}
