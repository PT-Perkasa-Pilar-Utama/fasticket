import { TICKET_CODE_PREFIX } from "@fasticket/shared";
import { type DemoHandler, failure, json } from "../../lib/demo";

let serial = 0;
const handler: DemoHandler = async (url, init) => {
  if (url.pathname.endsWith("/projects") && (!init.method || init.method === "GET"))
    return json([
      { id: "PRJ-001", name: "JFAST" },
      { id: "PRJ-002", name: "Catalog App" },
    ]);
  if (!url.pathname.endsWith("/tickets") || init.method !== "POST") return;
  const body = init.body;
  if (!(body instanceof FormData)) return failure("Format tiket tidak valid.");
  const date = new Intl.DateTimeFormat("sv-SE", { timeZone: "Asia/Jakarta" })
    .format(new Date())
    .replaceAll("-", "");
  serial += 1;
  return json(
    {
      id: crypto.randomUUID(),
      code: `${TICKET_CODE_PREFIX}-${date}-${String(serial).padStart(4, "0")}`,
      title: body.get("title"),
    },
    201,
  );
};
export default handler;
