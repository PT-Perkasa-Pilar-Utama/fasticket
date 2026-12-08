import { TICKET_CODE_PREFIX, TICKET_STATUSES } from "@fasticket/shared";
import { type DemoHandler, failure, json } from "../../lib/demo";
import type { TicketRow } from "./api";

let serial = 0;
const tickets: TicketRow[] = [];
function list(url: URL): Response {
  const page = Math.max(1, Number(url.searchParams.get("page")) || 1);
  return Response.json({
    data: tickets.slice((page - 1) * 6, page * 6),
    meta: { page, pageSize: 6, total: tickets.length, totalPages: Math.ceil(tickets.length / 6) },
  });
}
const handler: DemoHandler = async (url, init) => {
  if (url.pathname.endsWith("/projects") && (!init.method || init.method === "GET"))
    return json([
      { id: "PRJ-001", name: "JFAST" },
      { id: "PRJ-002", name: "Catalog App" },
    ]);
  if (!url.pathname.endsWith("/tickets")) return;
  if (!init.method || init.method === "GET") return list(url);
  if (init.method !== "POST") return;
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
