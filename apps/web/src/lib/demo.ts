import { ALL_PERMISSIONS } from "@fasticket/shared";
export type DemoHandler = (url: URL, init: RequestInit) => Promise<Response | undefined>;
const handlers = import.meta.glob<{ default: DemoHandler }>("../features/*/demo.ts");
export function json(data: unknown, status = 200): Response {
  return Response.json({ data }, { status });
}
export function failure(message: string, code = "VALIDATION_ERROR"): Response {
  return Response.json({ error: { code, message } }, { status: 422 });
}
export async function demoFetch(
  input: RequestInfo | URL,
  init: RequestInit = {},
): Promise<Response> {
  const url = new URL(input instanceof Request ? input.url : String(input), window.location.origin);
  if (url.pathname.endsWith("/auth/me"))
    return json({
      id: "USR-001",
      username: "admin",
      name: "Admin PPU",
      role: { id: "admin", name: "Admin" },
      division: { id: "hr", name: "HR" },
      permissions: ALL_PERMISSIONS,
    });
  if (url.pathname.endsWith("/auth/logout")) return new Response(null, { status: 204 });
  for (const load of Object.values(handlers)) {
    const response = await (await load()).default(url, init);
    if (response) return response;
  }
  if (url.pathname.endsWith("/divisions"))
    return json(
      [
        "HR",
        "Infrastructure",
        "Engineer",
        "Marketing",
        "Business Analyst",
        "Project Management",
      ].map((name) => ({ id: name, name })),
    );
  if (url.pathname.endsWith("/categories"))
    return json(
      ["New Email Creation", "Project Issue", "Server Issue", "Access Request"].map((name) => ({
        id: name,
        name,
      })),
    );
  return failure("Endpoint demo belum tersedia.", "NOT_FOUND");
}
