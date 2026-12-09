import type { PendingRange, TicketDto, TicketPriority, TicketStatus } from "@fasticket/shared";
import { and, count, eq, inArray, isNull, ne, or, sql } from "drizzle-orm";
import { type DbExecutor, db } from "../../shared/db/client";
import {
  categories,
  divisions,
  projects,
  ticketAttachments,
  ticketCodeCounters,
  ticketComments,
  tickets,
  users,
} from "../../shared/db/schema";

export interface TicketInsertValues {
  id?: string;
  ticketCode: string;
  title: string;
  description: string;
  categoryId: string;
  projectId: string | null;
  destinationDivisionId: string;
  createdById: string;
  priority: TicketPriority;
  status: TicketStatus;
}

export interface AttachmentInsertRow {
  ticketId: string;
  uploadedById: string;
  originalName: string;
  mimeType: string;
  sizeBytes: number;
  storageKey: string;
  sha256: string;
}

export interface RawTicketRow {
  id: string;
  ticketCode: string;
  title: string;
  description: string;
  status: string;
  priority: string;
  categoryId: string;
  projectId: string | null;
  destinationDivisionId: string;
  createdById: string;
  assigneeId: string | null;
  pendingEstimate: number | null;
  pendingRange: string | null;
  pendingReason: string | null;
  pendingAt: Date | null;
  acknowledgedAt: Date | null;
  fixedAt: Date | null;
  doneAt: Date | null;
  createdAt: Date;
  updatedAt: Date;
}

export interface TicketsRepository {
  runInTransaction<T>(fn: (tx: DbExecutor) => Promise<T>): Promise<T>;
  nextDailyTicketNumber(isoDay: string, executor?: DbExecutor): Promise<number>;
  insertTicket(values: TicketInsertValues, executor?: DbExecutor): Promise<string>;
  insertAttachments(rows: readonly AttachmentInsertRow[], executor?: DbExecutor): Promise<void>;
  listReferencedAttachmentKeys(
    storageKeys: readonly string[],
    executor?: DbExecutor,
  ): Promise<Set<string>>;
  findTicketDtoById(id: string, executor?: DbExecutor): Promise<TicketDto | null>;
  hasTicketsForUser(userId: string, executor?: DbExecutor): Promise<boolean>;
  hasActiveTicketsForProject(projectId: string, executor?: DbExecutor): Promise<boolean>;
  hasActiveTicketsForCategory(categoryId: string, executor?: DbExecutor): Promise<boolean>;
}

export const TICKET_BASE_COLUMNS = {
  id: tickets.id,
  ticketCode: tickets.ticketCode,
  title: tickets.title,
  description: tickets.description,
  status: tickets.status,
  priority: tickets.priority,
  categoryId: tickets.categoryId,
  projectId: tickets.projectId,
  destinationDivisionId: tickets.destinationDivisionId,
  createdById: tickets.createdById,
  assigneeId: tickets.assigneeId,
  pendingEstimate: tickets.pendingEstimate,
  pendingRange: tickets.pendingRange,
  pendingReason: tickets.pendingReason,
  pendingAt: tickets.pendingAt,
  acknowledgedAt: tickets.acknowledgedAt,
  fixedAt: tickets.fixedAt,
  doneAt: tickets.doneAt,
  createdAt: tickets.createdAt,
  updatedAt: tickets.updatedAt,
} as const;

interface TicketHydrationMaps {
  catMap: Map<string, { id: string; name: string }>;
  projMap: Map<string, { id: string; name: string }>;
  divMap: Map<string, { id: string; name: string }>;
  userMap: Map<string, { id: string; name: string; username: string }>;
  attMap: Map<string, number>;
  cmtMap: Map<string, number>;
}

function buildPendingInfo(row: RawTicketRow): TicketDto["pending"] {
  if (
    row.pendingEstimate === null ||
    row.pendingRange === null ||
    row.pendingReason === null ||
    row.pendingAt === null
  ) {
    return null;
  }
  return {
    estimate: row.pendingEstimate,
    range: row.pendingRange as PendingRange,
    reason: row.pendingReason,
    pendingAt: row.pendingAt.toISOString(),
  };
}

function toIsoOrNull(value: Date | null): string | null {
  return value ? value.toISOString() : null;
}

function resolveOptionalRef<T>(id: string | null, map: Map<string, T>, fallback: T): T | null {
  if (id === null) return null;
  return map.get(id) ?? fallback;
}

function mapRawTicketToDto(row: RawTicketRow, maps: TicketHydrationMaps): TicketDto {
  return {
    id: row.id,
    code: row.ticketCode,
    title: row.title,
    description: row.description,
    status: row.status as TicketStatus,
    priority: row.priority as TicketPriority,
    category: maps.catMap.get(row.categoryId) ?? { id: row.categoryId, name: "" },
    project: resolveOptionalRef(row.projectId, maps.projMap, {
      id: row.projectId ?? "",
      name: "",
    }),
    destinationDivision: maps.divMap.get(row.destinationDivisionId) ?? {
      id: row.destinationDivisionId,
      name: "",
    },
    createdBy: maps.userMap.get(row.createdById) ?? { id: row.createdById, name: "", username: "" },
    assignee: resolveOptionalRef(row.assigneeId, maps.userMap, {
      id: row.assigneeId ?? "",
      name: "",
      username: "",
    }),
    pending: buildPendingInfo(row),
    attachmentCount: maps.attMap.get(row.id) ?? 0,
    commentCount: maps.cmtMap.get(row.id) ?? 0,
    acknowledgedAt: toIsoOrNull(row.acknowledgedAt),
    fixedAt: toIsoOrNull(row.fixedAt),
    doneAt: toIsoOrNull(row.doneAt),
    createdAt: row.createdAt.toISOString(),
    updatedAt: row.updatedAt.toISOString(),
  };
}

export async function hydrateTicketDtos(
  rows: readonly RawTicketRow[],
  executor: DbExecutor,
): Promise<TicketDto[]> {
  if (rows.length === 0) return [];

  const ticketIds = rows.map((r) => r.id);
  const categoryIds = [...new Set(rows.map((r) => r.categoryId))];
  const projectIds = [
    ...new Set(rows.map((r) => r.projectId).filter((v): v is string => v !== null)),
  ];
  const divisionIds = [...new Set(rows.map((r) => r.destinationDivisionId))];
  const userIds = [
    ...new Set(
      rows.flatMap((r) => [r.createdById, r.assigneeId]).filter((v): v is string => v !== null),
    ),
  ];

  const [catRows, projRows, divRows, userRows, attCounts, cmtCounts] = await Promise.all([
    executor
      .select({ id: categories.id, name: categories.name })
      .from(categories)
      .where(inArray(categories.id, categoryIds)),
    projectIds.length > 0
      ? executor
          .select({ id: projects.id, name: projects.name })
          .from(projects)
          .where(inArray(projects.id, projectIds))
      : Promise.resolve([]),
    executor
      .select({ id: divisions.id, name: divisions.name })
      .from(divisions)
      .where(inArray(divisions.id, divisionIds)),
    executor
      .select({ id: users.id, name: users.name, username: users.username })
      .from(users)
      .where(inArray(users.id, userIds)),
    executor
      .select({ ticketId: ticketAttachments.ticketId, total: count() })
      .from(ticketAttachments)
      .where(inArray(ticketAttachments.ticketId, ticketIds))
      .groupBy(ticketAttachments.ticketId),
    executor
      .select({ ticketId: ticketComments.ticketId, total: count() })
      .from(ticketComments)
      .where(inArray(ticketComments.ticketId, ticketIds))
      .groupBy(ticketComments.ticketId),
  ]);

  const maps: TicketHydrationMaps = {
    catMap: new Map(catRows.map((c) => [c.id, c])),
    projMap: new Map(projRows.map((p) => [p.id, p])),
    divMap: new Map(divRows.map((d) => [d.id, d])),
    userMap: new Map(userRows.map((u) => [u.id, u])),
    attMap: new Map(attCounts.map((a) => [a.ticketId, Number(a.total)])),
    cmtMap: new Map(cmtCounts.map((c) => [c.ticketId, Number(c.total)])),
  };

  return rows.map((row) => mapRawTicketToDto(row, maps));
}

export const drizzleTicketsRepository: TicketsRepository = {
  runInTransaction(fn) {
    return db.transaction((tx) => fn(tx));
  },

  async nextDailyTicketNumber(isoDay, executor = db) {
    const rows = await executor
      .insert(ticketCodeCounters)
      .values({ day: isoDay, lastNumber: 1, updatedAt: new Date() })
      .onConflictDoUpdate({
        target: ticketCodeCounters.day,
        set: {
          lastNumber: sql`${ticketCodeCounters.lastNumber} + 1`,
          updatedAt: new Date(),
        },
      })
      .returning({ lastNumber: ticketCodeCounters.lastNumber });

    const counter = rows[0];
    if (!counter) throw new Error("Failed to increment ticket code counter");
    return counter.lastNumber;
  },

  async insertTicket(values, executor = db) {
    const rows = await executor.insert(tickets).values(values).returning({ id: tickets.id });
    const created = rows[0];
    if (!created) throw new Error("Failed to insert ticket");
    return created.id;
  },

  async insertAttachments(rows, executor = db) {
    if (rows.length === 0) return;
    await executor.insert(ticketAttachments).values([...rows]);
  },

  async listReferencedAttachmentKeys(storageKeys, executor = db) {
    if (storageKeys.length === 0) return new Set<string>();
    const rows = await executor
      .select({ storageKey: ticketAttachments.storageKey })
      .from(ticketAttachments)
      .where(inArray(ticketAttachments.storageKey, [...storageKeys]));
    return new Set(rows.map((row) => row.storageKey));
  },

  async findTicketDtoById(id, executor = db) {
    const rows = await executor
      .select(TICKET_BASE_COLUMNS)
      .from(tickets)
      .where(and(eq(tickets.id, id), isNull(tickets.deletedAt)))
      .limit(1);

    if (rows.length === 0) return null;
    const hydrated = await hydrateTicketDtos(rows, executor);
    return hydrated[0] ?? null;
  },

  async hasTicketsForUser(userId, executor = db) {
    const rows = await executor
      .select({ id: tickets.id })
      .from(tickets)
      .where(
        and(
          isNull(tickets.deletedAt),
          or(eq(tickets.createdById, userId), eq(tickets.assigneeId, userId)),
        ),
      )
      .limit(1);
    return rows.length > 0;
  },

  async hasActiveTicketsForProject(projectId, executor = db) {
    const rows = await executor
      .select({ id: tickets.id })
      .from(tickets)
      .where(
        and(
          isNull(tickets.deletedAt),
          eq(tickets.projectId, projectId),
          ne(tickets.status, "Done"),
        ),
      )
      .limit(1);
    return rows.length > 0;
  },

  async hasActiveTicketsForCategory(categoryId, executor = db) {
    const rows = await executor
      .select({ id: tickets.id })
      .from(tickets)
      .where(
        and(
          isNull(tickets.deletedAt),
          eq(tickets.categoryId, categoryId),
          ne(tickets.status, "Done"),
        ),
      )
      .limit(1);
    return rows.length > 0;
  },
};
