import { type DbExecutor, db } from "../../shared/db/client";
import { auditLogs } from "../../shared/db/schema";

export interface AuditInsertRow {
  actorUserId: string | null;
  action: string;
  entityType: string;
  entityId: string | null;
  metadata: Record<string, unknown> | null;
  ipAddress: string | null;
  userAgent: string | null;
}

export async function insertAuditLog(
  row: AuditInsertRow,
  executor: DbExecutor = db,
): Promise<void> {
  await executor.insert(auditLogs).values({
    actorUserId: row.actorUserId,
    action: row.action,
    entityType: row.entityType,
    entityId: row.entityId,
    metadata: row.metadata,
    ipAddress: row.ipAddress,
    userAgent: row.userAgent,
  });
}
