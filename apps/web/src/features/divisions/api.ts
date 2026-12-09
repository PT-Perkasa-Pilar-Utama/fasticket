import { contractClient, unwrap } from "../../lib/client";
import { collectPages, type Resource } from "../../lib/resources";
import type { Division, Input } from "./schema";

export type { Division, Input } from "./schema";
export { DivisionInput } from "./schema";

const divisions = contractClient<{ api: { v1: { divisions: Resource<Division, Input> } } }>().api.v1
  .divisions;

export async function listDivisions(): Promise<Division[]> {
  return collectPages(async (page) =>
    unwrap(
      await divisions.get({ query: { page, pageSize: 100, sort: "createdAt", order: "desc" } }),
    ),
  );
}

export async function saveDivision(input: Input, id?: string): Promise<void> {
  unwrap(id ? await divisions({ id }).patch(input) : await divisions.post(input));
}

export async function deleteDivision(id: string): Promise<void> {
  const result = await divisions({ id }).delete();
  if (result.error) unwrap(result);
}
