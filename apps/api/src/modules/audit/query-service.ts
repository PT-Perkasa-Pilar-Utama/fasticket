import {
  type ApiCollection,
  AUDIT_DEFAULT_PAGE_SIZE,
  type AuditLogDto,
  buildPaginationMeta,
  DEFAULT_PAGE,
  type ListAuditQuery,
} from "@fasticket/shared";
import type { Actor } from "../../shared/auth";
import { forbiddenError, validationError } from "../../shared/errors";
import { findUsersSummaryByIds, type UserSummaryRef } from "../users/service";
import { type AuditLogRecord, type AuditRepository, drizzleAuditRepository } from "./repository";

// Daily check keeps setInterval well under the 32-bit timer cap while enforcing 24-month retention.
export const DEFAULT_AUDIT_RETENTION_INTERVAL_MS = 24 * 60 * 60 * 1000;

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
  return new Date(Date.UTC(now.getUTCFullYear() - 2, now.getUTCMonth(), now.getUTCDate()));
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

export interface AuditRetentionScheduleOptions {
  intervalMs?: number;
  runOnStart?: boolean;
  runCleanup?: () => Promise<number>;
  onError?: (error: unknown) => void;
}

/**
 * Enforces the 24-month audit retention policy (technical spec 15.5 / NFR 8.7).
 * Uses a daily check interval (safely below the 32-bit setInterval cap) and
 * executes one non-blocking startup pass by default so restarts never defer
 * monthly cleanup indefinitely.
 */
export function startAuditRetentionCleanupSchedule(options: AuditRetentionScheduleOptions = {}): {
  stop: () => void;
} {
  const intervalMs = options.intervalMs ?? DEFAULT_AUDIT_RETENTION_INTERVAL_MS;
  const runOnStart = options.runOnStart ?? true;
  const runCleanup = options.runCleanup ?? (() => auditQueryService.purgeExpiredLogs());
  const onError =
    options.onError ??
    ((error: unknown) => {
      console.error({ event: "audit_retention_cleanup_failed", error });
    });

  let running = false;
  const triggerCleanup = () => {
    if (running) return;
    running = true;
    void runCleanup()
      .catch(onError)
      .finally(() => {
        running = false;
      });
  };

  if (runOnStart) {
    triggerCleanup();
  }
  const timer = setInterval(triggerCleanup, intervalMs);

  timer.unref?.();
  return { stop: () => clearInterval(timer) };
}
