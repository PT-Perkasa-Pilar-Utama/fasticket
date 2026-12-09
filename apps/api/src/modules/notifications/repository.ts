import { type DbExecutor, db } from "../../shared/db/client";
import { notifications } from "../../shared/db/schema";

export interface NotificationInsertRow {
  userId: string;
  ticketId: string | null;
  type: string;
  title: string;
  body: string | null;
}

export async function insertNotifications(
  rows: readonly NotificationInsertRow[],
  executor: DbExecutor = db,
): Promise<void> {
  if (rows.length === 0) return;
  await executor.insert(notifications).values([...rows]);
}
