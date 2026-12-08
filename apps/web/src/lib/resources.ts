import { contractClient, type Endpoint, unwrap } from "./client";
export interface Option { id: string; name: string }
export interface Collection<T> { data: T[]; meta?: { total: number; page: number; pageSize: number; totalPages: number } }
export type Resource<T, Input> = { get: Endpoint<unknown, Collection<T>>; post: Endpoint<Input, { data: T }>; ":id": { get: Endpoint<unknown, { data: T }>; patch: Endpoint<Partial<Input>, { data: T }>; delete: Endpoint<unknown, undefined> } };
type Routes = { api: { v1: { divisions: { get: Endpoint<unknown, Collection<Option>> }; roles: { get: Endpoint<unknown, Collection<Option>> }; projects: { get: Endpoint<unknown, Collection<Option>> }; categories: { get: Endpoint<unknown, Collection<Option>> } } } };
const catalog = contractClient<Routes>().api.v1;
export async function getOptions(kind: "divisions" | "roles" | "projects" | "categories"): Promise<Option[]> {
  const result = unwrap(await catalog[kind].get({ query: { pageSize: 100 } }));
  if (!result) throw new Error("Daftar pilihan tidak tersedia.");
  return result.data;
}
