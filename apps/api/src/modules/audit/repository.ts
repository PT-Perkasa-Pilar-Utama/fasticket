import type { SortOrder } from "@fasticket/shared";
import { and, asc, desc, eq, gte, lt, lte, type SQL, sql } from "drizzle-orm";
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

export interface AuditLogRecord {
  id: string;
  actorUserId: string | null;
  action: string;
  entityType: string;
  entityId: string | null;
  metadata: Record<string, unknown> | null;
  ipAddress: string | null;
  userAgent: string | null;
  createdAt: Date;
}

export interface ListAuditRepoInput {
  fromDate?: Date;
  toDate?: Date;
  actorId?: string;
  action?: string;
  entityType?: string;
  entityId?: string;
  page: number;
  pageSize: number;
  order: SortOrder;
}

export interface AuditRepository {
  listAuditLogs(
    input: ListAuditRepoInput,
    executor?: DbExecutor,
  ): Promise<{ items: AuditLogRecord[]; total: number }>;
  deleteOlderThan(cutoff: Date, executor?: DbExecutor): Promise<number>;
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

function buildAuditWhere(input: ListAuditRepoInput): SQL | undefined {
  const conditions: SQL[] = [];
  if (input.fromDate) conditions.push(gte(auditLogs.createdAt, input.fromDate));
  if (input.toDate) conditions.push(lte(auditLogs.createdAt, input.toDate));
  if (input.actorId) conditions.push(eq(auditLogs.actorUserId, input.actorId));
  if (input.action) conditions.push(eq(auditLogs.action, input.action));
  if (input.entityType) conditions.push(eq(auditLogs.entityType, input.entityType));
  if (input.entityId) conditions.push(eq(auditLogs.entityId, input.entityId));
  return conditions.length > 0 ? and(...conditions) : undefined;
}

export const drizzleAuditRepository: AuditRepository = {
  async listAuditLogs(input, executor = db) {
    const whereClause = buildAuditWhere(input);
    const offset = (input.page - 1) * input.pageSize;
    const orderBy =
      input.order === "asc"
        ? [asc(auditLogs.createdAt), asc(auditLogs.id)]
        : [desc(auditLogs.createdAt), desc(auditLogs.id)];

    const [rows, countRows] = await Promise.all([
      executor
        .select()
        .from(auditLogs)
        .where(whereClause)
        .orderBy(...orderBy)
        .limit(input.pageSize)
        .offset(offset),
      executor.select({ count: sql<number>`count(*)::int` }).from(auditLogs).where(whereClause),
    ]);

    return {
      items: rows.map((row) => ({
        ...row,
        metadata: (row.metadata as Record<string, unknown> | null) ?? null,
      })),
      total: countRows[0]?.count ?? 0,
    };
  },

  async deleteOlderThan(cutoff, executor = db) {
    const deleted = await executor
      .delete(auditLogs)
      .where(lt(auditLogs.createdAt, cutoff))
      .returning({ id: auditLogs.id });
    return deleted.length;
  },
};
