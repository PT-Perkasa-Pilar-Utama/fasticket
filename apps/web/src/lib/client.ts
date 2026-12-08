import { treaty } from "@elysiajs/eden";
import type { App } from "@fasticket/api";
export const demoMode = import.meta.env.DEV && import.meta.env.MODE === "demo";
export interface ApiErrorBody { error: { code: string; message: string; fields?: { field: string; message: string }[] } }
export type Endpoint<Body, Data, Query = Record<string, string | number | undefined>> = {
  body: Body; params: Record<string, string>; query: Query; headers: undefined;
  response: { 200: Data; 201: Data; 204: undefined; 400: ApiErrorBody; 401: ApiErrorBody; 403: ApiErrorBody; 404: ApiErrorBody; 409: ApiErrorBody; 422: ApiErrorBody };
};
const fetcher = Object.assign(async (input: RequestInfo | URL, init?: RequestInit): Promise<Response> => {
  const response = demoMode ? await (await import("./demo")).demoFetch(input, init) : await globalThis.fetch(input, init);
  if (response.status === 401 && window.location.pathname !== "/login") window.location.assign("/login");
  return response;
}, { preconnect: globalThis.fetch.preconnect });
// Extend the health-only scaffold with spec contracts until the BE cards export their routes.
export function contractClient<Routes>() { return treaty<App & { "~Routes": Routes }>(import.meta.env.VITE_API_URL ?? window.location.origin, { fetch: { credentials: "include" }, fetcher, parseDate: false }); }
export function message(error: unknown): string { return error instanceof Error ? error.message : "Terjadi kesalahan. Silakan coba lagi."; }
export function unwrap<T>(result: { data: T | null; error: unknown }): T {
  if (result.error) {
    const value = result.error;
    if (typeof value === "object" && value !== null && "value" in value) {
      const body = value.value;
      if (typeof body === "object" && body !== null && "error" in body) {
        const detail = body.error;
        if (typeof detail === "object" && detail !== null && "message" in detail) throw new Error(String(detail.message));
      }
    }
    throw new Error("Layanan belum tersedia. Silakan coba lagi.");
  }
  if (result.data === null) throw new Error("Respons layanan tidak valid.");
  return result.data;
}
