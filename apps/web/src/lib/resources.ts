import { contractClient, type Endpoint, unwrap } from "./client";
export interface Option {
  id: string;
  name: string;
}
export interface Collection<T> {
  data: T[];
  meta?: { total: number; page: number; pageSize: number; totalPages: number };
}
export async function collectPages<T>(
  load: (page: number) => Promise<Collection<T> | undefined>,
): Promise<T[]> {
  const rows: T[] = [];
  let page = 1;
  for (;;) {
    const result = await load(page);
    if (!result) throw new Error("Data tidak tersedia.");
    rows.push(...result.data);
    if (!result.meta || page >= result.meta.totalPages) return rows;
    page += 1;
  }
}
export type Resource<T, Input> = {
  get: Endpoint<unknown, Collection<T>>;
  post: Endpoint<Input, { data: T }>;
  ":id": {
    get: Endpoint<unknown, { data: T }>;
    patch: Endpoint<Partial<Input>, { data: T }>;
    delete: Endpoint<unknown, undefined>;
  };
};
type Routes = {
  api: {
    v1: {
      divisions: { get: Endpoint<unknown, Collection<Option>> };
      roles: { get: Endpoint<unknown, Collection<Option>> };
      projects: { get: Endpoint<unknown, Collection<Option>> };
      categories: { get: Endpoint<unknown, Collection<Option>> };
    };
  };
};
const catalog = contractClient<Routes>().api.v1;
export async function getOptions(
  kind: "divisions" | "roles" | "projects" | "categories",
): Promise<Option[]> {
  return collectPages(async (page) =>
    unwrap(await catalog[kind].get({ query: { page, pageSize: 100 } })),
  );
}
