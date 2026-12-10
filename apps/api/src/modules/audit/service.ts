import type { DbExecutor } from "../../shared/db/client";
import { insertAuditLog } from "./repository";

export interface RecordAuditInput {
  actorUserId: string | null;
  action: string;
  entityType: string;
  entityId: string | null;
  metadata?: Record<string, unknown>;
  ipAddress?: string | null;
  userAgent?: string | null;
}

export async function recordAudit(input: RecordAuditInput, executor?: DbExecutor): Promise<void> {
  await insertAuditLog(
    {
      actorUserId: input.actorUserId,
      action: input.action,
      entityType: input.entityType,
      entityId: input.entityId,
      metadata: input.metadata ?? null,
      ipAddress: input.ipAddress ?? null,
      userAgent: input.userAgent ?? null,
    },
    executor,
  );
}
