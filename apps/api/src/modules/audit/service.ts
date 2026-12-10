import {
  type ApiCollection,
  AUDIT_DEFAULT_PAGE_SIZE,
  type AuditLogDto,
  buildPaginationMeta,
  DEFAULT_PAGE,
  type ListAuditQuery,
} from "@fasticket/shared";
import type { Actor } from "../../shared/auth";
import type { DbExecutor } from "../../shared/db/client";
import { forbiddenError, validationError } from "../../shared/errors";
import { findUsersSummaryByIds, type UserSummaryRef } from "../users/service";
import {
  type AuditLogRecord,
  type AuditRepository,
  drizzleAuditRepository,
  insertAuditLog,
} from "./repository";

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

export interface AuditQueryServiceDeps {
  repository: AuditRepository;
  findUsersSummaryByIds: (
    userIds: readonly string[],
  ) => Promise<ReadonlyMap<string, UserSummaryRef>>;
  now?: () => Date;
}

export interface AuditQueryService {
  listAuditLogs(actor: Actor, query: ListAuditQuery): Promise<ApiCollection<AuditLogDto>>;
  purgeExpiredLogs(): Promise<number>;
}

function isValidIsoDate(value: string): boolean {
  const parsed = new Date(`${value}T00:00:00.000Z`);
  return !Number.isNaN(parsed.getTime()) && parsed.toISOString().slice(0, 10) === value;
}

function parseDateBounds(
  from: string | undefined,
  to: string | undefined,
): { fromDate?: Date; toDate?: Date } {
  if (from && !isValidIsoDate(from)) {
    throw validationError("Tanggal mulai tidak valid.", [
      { field: "from", message: "Tanggal mulai tidak valid." },
    ]);
  }
  if (to && !isValidIsoDate(to)) {
    throw validationError("Tanggal akhir tidak valid.", [
      { field: "to", message: "Tanggal akhir tidak valid." },
    ]);
  }
  if (from && to && to < from) {
    throw validationError("Tanggal akhir tidak boleh sebelum tanggal mulai.", [
      { field: "to", message: "Tanggal akhir tidak boleh sebelum tanggal mulai." },
    ]);
  }
  return {
    fromDate: from ? new Date(`${from}T00:00:00.000+07:00`) : undefined,
    toDate: to ? new Date(`${to}T23:59:59.999+07:00`) : undefined,
  };
}

function toAuditDto(
  row: AuditLogRecord,
  actorsById: ReadonlyMap<string, UserSummaryRef>,
): AuditLogDto {
  const actor = row.actorUserId ? (actorsById.get(row.actorUserId) ?? null) : null;
  return {
    id: row.id,
    actor,
    action: row.action,
    entityType: row.entityType,
    entityId: row.entityId,
    metadata: row.metadata,
    ipAddress: row.ipAddress,
    userAgent: row.userAgent,
    createdAt: row.createdAt.toISOString(),
  };
}

export function computeAuditRetentionCutoff(now: Date): Date {
  const twoYearsAgo = new Date(
    Date.UTC(now.getUTCFullYear() - 2, now.getUTCMonth(), now.getUTCDate()),
  );
  const startOfCurrentYear = new Date(Date.UTC(now.getUTCFullYear(), 0, 1));
  return twoYearsAgo < startOfCurrentYear ? twoYearsAgo : startOfCurrentYear;
}

export function createAuditQueryService(deps: AuditQueryServiceDeps): AuditQueryService {
  const now = deps.now ?? (() => new Date());

  return {
    async listAuditLogs(actor, query) {
      if (actor.roleName !== "Admin") {
        throw forbiddenError("Hanya Admin yang dapat melihat audit trail.");
      }

      const { fromDate, toDate } = parseDateBounds(query.from, query.to);
      const page = query.page ?? DEFAULT_PAGE;
      const pageSize = query.pageSize ?? AUDIT_DEFAULT_PAGE_SIZE;
      const order = query.order ?? "desc";

      const result = await deps.repository.listAuditLogs({
        fromDate,
        toDate,
        actorId: query.actorId,
        action: query.action,
        entityType: query.entityType,
        entityId: query.entityId,
        page,
        pageSize,
        order,
      });

      const actorIds = result.items
        .map((row) => row.actorUserId)
        .filter((id): id is string => id !== null);
      const actorsById = await deps.findUsersSummaryByIds(actorIds);

      return {
        data: result.items.map((row) => toAuditDto(row, actorsById)),
        meta: buildPaginationMeta(page, pageSize, result.total),
      };
    },

    async purgeExpiredLogs() {
      const cutoff = computeAuditRetentionCutoff(now());
      return deps.repository.deleteOlderThan(cutoff);
    },
  };
}

export const auditQueryService = createAuditQueryService({
  repository: drizzleAuditRepository,
  findUsersSummaryByIds,
});
