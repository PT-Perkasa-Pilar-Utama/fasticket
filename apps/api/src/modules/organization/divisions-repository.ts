import type { DivisionDto, DivisionSortField, ListDivisionsQuery } from "@fasticket/shared";
import { and, asc, count, desc, eq, ilike, inArray, isNull, type SQL } from "drizzle-orm";
import { type DbExecutor, db } from "../../shared/db/client";
import { divisions } from "../../shared/db/schema";

export interface ActiveDivisionRef {
  id: string;
  name: string;
}

export interface DivisionsRepository {
  runInTransaction<T>(fn: (tx: DbExecutor) => Promise<T>): Promise<T>;
  listDivisions(
    query: Required<Pick<ListDivisionsQuery, "page" | "pageSize" | "sort" | "order">> &
      Pick<ListDivisionsQuery, "q">,
    executor?: DbExecutor,
  ): Promise<{ items: DivisionDto[]; total: number }>;
  findDivisionById(id: string, executor?: DbExecutor): Promise<DivisionDto | null>;
  lockActiveDivisionForDelete(id: string, executor?: DbExecutor): Promise<ActiveDivisionRef | null>;
  insertDivision(name: string, executor?: DbExecutor): Promise<DivisionDto>;
  updateDivision(
    id: string,
    name: string,
    updatedAt: Date,
    executor?: DbExecutor,
  ): Promise<DivisionDto | null>;
  softDeleteDivision(id: string, deletedAt: Date, executor?: DbExecutor): Promise<void>;
}

interface RawDivisionRow {
  id: string;
  name: string;
  createdAt: Date;
  updatedAt: Date;
}

const DIVISION_COLUMNS = {
  id: divisions.id,
  name: divisions.name,
  createdAt: divisions.createdAt,
  updatedAt: divisions.updatedAt,
} as const;

function mapDivisionRow(row: RawDivisionRow): DivisionDto {
  return {
    id: row.id,
    name: row.name,
    createdAt: row.createdAt.toISOString(),
    updatedAt: row.updatedAt.toISOString(),
  };
}

function buildDivisionFilters(q: string | undefined): SQL {
  const conditions: SQL[] = [isNull(divisions.deletedAt)];
  if (q) conditions.push(ilike(divisions.name, `%${q}%`));
  return and(...conditions) ?? isNull(divisions.deletedAt);
}

function resolveDivisionSort(sort: DivisionSortField) {
  return sort === "name" ? divisions.name : divisions.createdAt;
}

export async function selectActiveDivisionById(
  id: string,
  executor: DbExecutor = db,
): Promise<ActiveDivisionRef | null> {
  // FOR SHARE serializes user division assignment against division soft-deletion (FOR UPDATE).
  const rows = await executor
    .select({ id: divisions.id, name: divisions.name })
    .from(divisions)
    .where(and(eq(divisions.id, id), isNull(divisions.deletedAt)))
    .for("share")
    .limit(1);

  return rows[0] ?? null;
}

export async function selectActiveDivisionOptions(
  executor: DbExecutor = db,
): Promise<ActiveDivisionRef[]> {
  return executor
    .select({ id: divisions.id, name: divisions.name })
    .from(divisions)
    .where(isNull(divisions.deletedAt))
    .orderBy(asc(divisions.name), asc(divisions.id));
}

export async function selectActiveDivisionOptionsPage(
  page: number,
  pageSize: number,
  executor: DbExecutor = db,
): Promise<{ items: ActiveDivisionRef[]; total: number }> {
  const whereClause = isNull(divisions.deletedAt);
  const offset = (page - 1) * pageSize;
  const [items, totalRows] = await Promise.all([
    executor
      .select({ id: divisions.id, name: divisions.name })
      .from(divisions)
      .where(whereClause)
      .orderBy(asc(divisions.name), asc(divisions.id))
      .limit(pageSize)
      .offset(offset),
    executor.select({ total: count() }).from(divisions).where(whereClause),
  ]);
  return { items, total: Number(totalRows[0]?.total ?? 0) };
}

export async function selectDivisionsByIds(
  ids: readonly string[],
  executor: DbExecutor = db,
): Promise<ActiveDivisionRef[]> {
  if (ids.length === 0) return [];
  return executor
    .select({ id: divisions.id, name: divisions.name })
    .from(divisions)
    .where(inArray(divisions.id, [...ids]));
}

export const drizzleDivisionsRepository: DivisionsRepository = {
  runInTransaction(fn) {
    return db.transaction((tx) => fn(tx));
  },

  async listDivisions(query, executor = db) {
    const whereClause = buildDivisionFilters(query.q);
    const sortColumn = resolveDivisionSort(query.sort);
    const orderClause = query.order === "asc" ? asc(sortColumn) : desc(sortColumn);
    const offset = (query.page - 1) * query.pageSize;

    const [rows, totalRows] = await Promise.all([
      executor
        .select(DIVISION_COLUMNS)
        .from(divisions)
        .where(whereClause)
        .orderBy(orderClause)
        .limit(query.pageSize)
        .offset(offset),
      executor.select({ total: count() }).from(divisions).where(whereClause),
    ]);

    return {
      items: rows.map(mapDivisionRow),
      total: Number(totalRows[0]?.total ?? 0),
    };
  },

  async findDivisionById(id, executor = db) {
    const rows = await executor
      .select(DIVISION_COLUMNS)
      .from(divisions)
      .where(and(eq(divisions.id, id), isNull(divisions.deletedAt)))
      .limit(1);
    const row = rows[0];
    return row ? mapDivisionRow(row) : null;
  },

  async lockActiveDivisionForDelete(id, executor = db) {
    const rows = await executor
      .select({ id: divisions.id, name: divisions.name })
      .from(divisions)
      .where(and(eq(divisions.id, id), isNull(divisions.deletedAt)))
      .for("update")
      .limit(1);
    return rows[0] ?? null;
  },

  async insertDivision(name, executor = db) {
    const rows = await executor.insert(divisions).values({ name }).returning(DIVISION_COLUMNS);
    const created = rows[0];
    if (!created) throw new Error("Failed to insert division");
    return mapDivisionRow(created);
  },

  async updateDivision(id, name, updatedAt, executor = db) {
    const rows = await executor
      .update(divisions)
      .set({ name, updatedAt })
      .where(and(eq(divisions.id, id), isNull(divisions.deletedAt)))
      .returning(DIVISION_COLUMNS);
    const updated = rows[0];
    return updated ? mapDivisionRow(updated) : null;
  },

  async softDeleteDivision(id, deletedAt, executor = db) {
    await executor
      .update(divisions)
      .set({ deletedAt, updatedAt: deletedAt })
      .where(and(eq(divisions.id, id), isNull(divisions.deletedAt)));
  },
};
