import type { DbExecutor } from "../../shared/db/client";
import { insertNotifications, type NotificationInsertRow } from "./repository";

export type { NotificationInsertRow };

export async function notifyUsers(
  rows: readonly NotificationInsertRow[],
  executor?: DbExecutor,
): Promise<void> {
  await insertNotifications(rows, executor);
}
