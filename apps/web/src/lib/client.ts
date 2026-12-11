import { treaty } from "@elysiajs/eden";
import type { App } from "@fasticket/api";
import { endSession } from "./query-client";
import { readError } from "./response-errors";
export interface ApiErrorBody {
  error: { code: string; message: string; fields?: { field: string; message: string }[] };
}
export type Endpoint<Body, Data, Query = Record<string, string | number | undefined>> = {
  body: Body;
  params: Record<string, string>;
  query: Query;
  headers: undefined;
  response: {
    200: Data;
    201: Data;
    202: Data;
    204: undefined;
    400: ApiErrorBody;
    401: ApiErrorBody;
    403: ApiErrorBody;
    404: ApiErrorBody;
    409: ApiErrorBody;
    422: ApiErrorBody;
  };
};
const fetcher = Object.assign(
  async (input: RequestInfo | URL, init?: RequestInit): Promise<Response> => {
    const response = await globalThis.fetch(input, init);
    if (
      response.status === 401 &&
      !["/login", "/register", "/forgot-password", "/reset-password"].includes(
        window.location.pathname,
      )
    )
      await endSession();
    return response;
  },
  { preconnect: globalThis.fetch.preconnect },
);
// Extend the health-only scaffold with spec contracts until the BE cards export their routes.
export function contractClient<Routes>(
  multipart?: FormData,
  onResponse?: (response: Response) => Promise<unknown>,
) {
  return treaty<App & { "~Routes": Routes }>(
    import.meta.env.VITE_API_URL ?? window.location.origin,
    {
      fetch: { credentials: "include" },
      fetcher,
      parseDate: false,
      onResponse,
      onRequest: (_path, request) => {
        if (!multipart) return;
        request.body = multipart;
        if (request.headers) Reflect.deleteProperty(request.headers, "content-type");
      },
    },
  );
}
export function message(error: unknown): string {
  return error instanceof Error ? error.message : "Terjadi kesalahan. Silakan coba lagi.";
}
export function unwrap<T>(result: { data: T | null; error: unknown }): T {
  if (result.error) throw readError(result.error);
  if (result.data === null) throw new Error("Respons layanan tidak valid.");
  return result.data;
}
