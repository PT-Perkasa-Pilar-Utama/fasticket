import { Value } from "@sinclair/typebox/value";
import { type DemoHandler, failure, json } from "../../lib/demo";
import { type Project, ProjectInput } from "./api";

let projects: Project[] = [
  { id: "PRJ-001", name: "JFAST", startDate: "2026-02-04", endDate: "2026-07-04" },
  { id: "PRJ-002", name: "Catalog App", startDate: "2026-02-04", endDate: null },
];
let nextProjectId = 3;
function remove(id: string | undefined): Response {
  if (id === "PRJ-002") return failure("This Project still has Active Ticket");
  projects = projects.filter((p) => p.id !== id);
  return new Response(null, { status: 204 });
}
const handler: DemoHandler = async (url, init) => {
  if (!url.pathname.includes("/projects")) return;
  const method = init.method ?? "GET";
  const id = url.pathname.split("/").pop();
  if (method === "GET") return json(projects);
  if (method === "DELETE") return remove(id);
  const raw: unknown = JSON.parse(String(init.body));
  if (!Value.Check(ProjectInput, raw)) return failure("Periksa field project.");
  const project: Project = {
    ...raw,
    id: method === "POST" ? `PRJ-${String(nextProjectId++).padStart(3, "0")}` : (id ?? ""),
  };
  projects =
    method === "POST" ? [...projects, project] : projects.map((p) => (p.id === id ? project : p));
  return json(project, method === "POST" ? 201 : 200);
};
export default handler;
