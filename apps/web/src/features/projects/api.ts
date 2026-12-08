import { type Static, Type } from "@sinclair/typebox";
import { contractClient, unwrap } from "../../lib/client";
import { collectPages, type Resource } from "../../lib/resources";
export const ProjectInput = Type.Object({
  name: Type.String({ minLength: 2, maxLength: 160 }),
  startDate: Type.String({ pattern: "^\\d{4}-\\d{2}-\\d{2}$" }),
  endDate: Type.Union([Type.String({ pattern: "^\\d{4}-\\d{2}-\\d{2}$" }), Type.Null()]),
});
export type Input = Static<typeof ProjectInput>;
export interface Project extends Input {
  id: string;
}
const projects = contractClient<{ api: { v1: { projects: Resource<Project, Input> } } }>().api.v1
  .projects;
export async function listProjects(): Promise<Project[]> {
  return collectPages(async (page) =>
    unwrap(await projects.get({ query: { page, pageSize: 100 } })),
  );
}
export async function saveProject(input: Input, id?: string): Promise<void> {
  unwrap(id ? await projects({ id }).patch(input) : await projects.post(input));
}
export async function deleteProject(id: string): Promise<void> {
  const result = await projects({ id }).delete();
  if (result.error) unwrap(result);
}
