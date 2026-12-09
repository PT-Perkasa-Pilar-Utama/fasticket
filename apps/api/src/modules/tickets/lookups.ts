import { inArray } from "drizzle-orm";
import { db } from "../../shared/db/client";
import { tickets } from "../../shared/db/schema";

export async function findTicketCodesByIds(
  ticketIds: readonly string[],
): Promise<ReadonlyMap<string, string>> {
  const uniqueIds = [...new Set(ticketIds)];
  if (uniqueIds.length === 0) {
    return new Map();
  }
  const rows = await db
    .select({ id: tickets.id, ticketCode: tickets.ticketCode })
    .from(tickets)
    .where(inArray(tickets.id, uniqueIds));
  return new Map(rows.map((row) => [row.id, row.ticketCode]));
}
