import { contractClient, unwrap } from "../../lib/client";
import { collectPages, type Resource } from "../../lib/resources";
import type { Category, Input } from "./schema";

export type { Category, Input } from "./schema";
export { CategoryInput } from "./schema";

const categories = contractClient<{ api: { v1: { categories: Resource<Category, Input> } } }>().api
  .v1.categories;

export async function listCategories(): Promise<Category[]> {
  return collectPages(async (page) =>
    unwrap(
      await categories.get({ query: { page, pageSize: 100, sort: "createdAt", order: "desc" } }),
    ),
  );
}

export async function saveCategory(input: Input, id?: string): Promise<void> {
  unwrap(id ? await categories({ id }).patch(input) : await categories.post(input));
}

export async function deleteCategory(id: string): Promise<void> {
  const result = await categories({ id }).delete();
  if (result.error) unwrap(result);
}
