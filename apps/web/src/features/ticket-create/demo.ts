import { TICKET_CODE_PREFIX, TICKET_STATUSES } from "@fasticket/shared";
import { type DemoHandler, failure, json } from "../../lib/demo";
import { getDemoActor } from "../../lib/demo-personas";
import { canCreateTicket } from "./access";
import type { TicketRow } from "./api";
import { initialTickets } from "./demo-data";

let serial = 0;
const tickets: TicketRow[] = initialTickets();
function matches(ticket: TicketRow, url: URL): boolean {
  const query = url.searchParams;
  const term = (query.get("q") ?? "").toLowerCase();
  if (!`${ticket.code} ${ticket.title}`.toLowerCase().includes(term)) return false;
  if (query.get("status") && ticket.status !== query.get("status")) return false;
  return !query.get("categoryId") || ticket.category.id === query.get("categoryId");
}
function list(url: URL): Response {
  const page = Math.max(1, Number(url.searchParams.get("page")) || 1);
  const direction = url.searchParams.get("order") === "asc" ? 1 : -1;
  const rows = tickets.filter((ticket) => matches(ticket, url));
  rows.sort((a, b) => {
    if (url.searchParams.get("sort") === "status")
      return a.status.localeCompare(b.status) * direction;
    return (Date.parse(a.createdAt) - Date.parse(b.createdAt)) * direction;
  });
  return Response.json({
    data: rows.slice((page - 1) * 6, page * 6),
    meta: { page, pageSize: 6, total: rows.length, totalPages: Math.ceil(rows.length / 6) },
  });
}
function categories(): Response {
  const names = [
    "New Email Creation",
    "Project Issue",
    "Server Issue",
    "Access Request",
    ...tickets.map((t) => t.category.name),
  ];
  return json([...new Set(names)].map((name) => ({ id: name, name })));
}
const handler: DemoHandler = async (url, init) => {
  if (url.pathname.endsWith("/categories")) return categories();
  if (url.pathname.endsWith("/projects") && (!init.method || init.method === "GET"))
    return json([
      { id: "PRJ-001", name: "JFAST" },
      { id: "PRJ-002", name: "Catalog App" },
    ]);
  if (!url.pathname.endsWith("/tickets")) return;
  if (!init.method || init.method === "GET") return list(url);
  if (init.method !== "POST") return;
  if (!canCreateTicket(getDemoActor()))
    return Response.json(
      {
        error: { code: "FORBIDDEN", message: "Anda tidak memiliki akses untuk menambahkan tiket." },
      },
      { status: 403 },
    );
  const body = init.body;
  if (!(body instanceof FormData)) return failure("Format tiket tidak valid.");
  const date = new Intl.DateTimeFormat("sv-SE", { timeZone: "Asia/Jakarta" })
    .format(new Date())
    .replaceAll("-", "");
  serial += 1;
  const categoryId = String(body.get("categoryId"));
  const ticket: TicketRow = {
    id: crypto.randomUUID(),
    code: `${TICKET_CODE_PREFIX}-${date}-${String(serial).padStart(4, "0")}`,
    title: String(body.get("title")),
    category: { id: categoryId, name: categoryId },
    status: TICKET_STATUSES[0],
    createdAt: new Date().toISOString(),
  };
  tickets.unshift(ticket);
  return json(ticket, 201);
};
export default handler;
