import type { CategoryDto, CategorySortField, ListCategoriesQuery } from "@fasticket/shared";
import { and, asc, count, desc, eq, ilike, inArray, isNull, type SQL } from "drizzle-orm";
import { type DbExecutor, db } from "../../shared/db/client";
import { categories } from "../../shared/db/schema";

export interface ActiveCategoryRef {
  id: string;
  name: string;
}

export interface CategoriesRepository {
  runInTransaction<T>(fn: (tx: DbExecutor) => Promise<T>): Promise<T>;
  listCategories(
    query: Required<Pick<ListCategoriesQuery, "page" | "pageSize" | "sort" | "order">> &
      Pick<ListCategoriesQuery, "q">,
    executor?: DbExecutor,
  ): Promise<{ items: CategoryDto[]; total: number }>;
  findCategoryById(id: string, executor?: DbExecutor): Promise<CategoryDto | null>;
  lockActiveCategoryForDelete(id: string, executor?: DbExecutor): Promise<ActiveCategoryRef | null>;
  insertCategory(name: string, executor?: DbExecutor): Promise<CategoryDto>;
  updateCategory(
    id: string,
    name: string,
    updatedAt: Date,
    executor?: DbExecutor,
  ): Promise<CategoryDto | null>;
  softDeleteCategory(id: string, deletedAt: Date, executor?: DbExecutor): Promise<void>;
}

interface RawCategoryRow {
  id: string;
  name: string;
  createdAt: Date;
  updatedAt: Date;
}

const CATEGORY_COLUMNS = {
  id: categories.id,
  name: categories.name,
  createdAt: categories.createdAt,
  updatedAt: categories.updatedAt,
} as const;

function mapCategoryRow(row: RawCategoryRow): CategoryDto {
  return {
    id: row.id,
    name: row.name,
    createdAt: row.createdAt.toISOString(),
    updatedAt: row.updatedAt.toISOString(),
  };
}

function buildCategoryFilters(q: string | undefined): SQL {
  const conditions: SQL[] = [isNull(categories.deletedAt)];
  if (q) conditions.push(ilike(categories.name, `%${q}%`));
  return and(...conditions) ?? isNull(categories.deletedAt);
}

function resolveCategorySort(sort: CategorySortField) {
  return sort === "name" ? categories.name : categories.createdAt;
}

export async function selectActiveCategoryById(
  id: string,
  executor: DbExecutor = db,
): Promise<ActiveCategoryRef | null> {
  // FOR SHARE serializes ticket creation against category soft-deletion (FOR UPDATE).
  const rows = await executor
    .select({ id: categories.id, name: categories.name })
    .from(categories)
    .where(and(eq(categories.id, id), isNull(categories.deletedAt)))
    .for("share")
    .limit(1);
  return rows[0] ?? null;
}

export async function selectCategoriesByIds(
  ids: readonly string[],
  executor: DbExecutor = db,
): Promise<ActiveCategoryRef[]> {
  if (ids.length === 0) return [];
  return executor
    .select({ id: categories.id, name: categories.name })
    .from(categories)
    .where(inArray(categories.id, [...ids]));
}

export async function selectActiveCategoryOptionsPage(
  page: number,
  pageSize: number,
  executor: DbExecutor = db,
): Promise<{ items: ActiveCategoryRef[]; total: number }> {
  const whereClause = isNull(categories.deletedAt);
  const offset = (page - 1) * pageSize;
  const [items, totalRows] = await Promise.all([
    executor
      .select({ id: categories.id, name: categories.name })
      .from(categories)
      .where(whereClause)
      .orderBy(asc(categories.name), asc(categories.id))
      .limit(pageSize)
      .offset(offset),
    executor.select({ total: count() }).from(categories).where(whereClause),
  ]);
  return { items, total: Number(totalRows[0]?.total ?? 0) };
}

export const drizzleCategoriesRepository: CategoriesRepository = {
  runInTransaction(fn) {
    return db.transaction((tx) => fn(tx));
  },

  async listCategories(query, executor = db) {
    const whereClause = buildCategoryFilters(query.q);
    const sortColumn = resolveCategorySort(query.sort);
    const orderClause = query.order === "asc" ? asc(sortColumn) : desc(sortColumn);
    const offset = (query.page - 1) * query.pageSize;

    const [rows, totalRows] = await Promise.all([
      executor
        .select(CATEGORY_COLUMNS)
        .from(categories)
        .where(whereClause)
        .orderBy(orderClause)
        .limit(query.pageSize)
        .offset(offset),
      executor.select({ total: count() }).from(categories).where(whereClause),
    ]);

    return {
      items: rows.map(mapCategoryRow),
      total: Number(totalRows[0]?.total ?? 0),
    };
  },

  async findCategoryById(id, executor = db) {
    const rows = await executor
      .select(CATEGORY_COLUMNS)
      .from(categories)
      .where(and(eq(categories.id, id), isNull(categories.deletedAt)))
      .limit(1);
    const row = rows[0];
    return row ? mapCategoryRow(row) : null;
  },

  async lockActiveCategoryForDelete(id, executor = db) {
    const rows = await executor
      .select({ id: categories.id, name: categories.name })
      .from(categories)
      .where(and(eq(categories.id, id), isNull(categories.deletedAt)))
      .for("update")
      .limit(1);
    return rows[0] ?? null;
  },

  async insertCategory(name, executor = db) {
    const rows = await executor.insert(categories).values({ name }).returning(CATEGORY_COLUMNS);
    const created = rows[0];
    if (!created) throw new Error("Failed to insert category");
    return mapCategoryRow(created);
  },

  async updateCategory(id, name, updatedAt, executor = db) {
    const rows = await executor
      .update(categories)
      .set({ name, updatedAt })
      .where(and(eq(categories.id, id), isNull(categories.deletedAt)))
      .returning(CATEGORY_COLUMNS);
    const updated = rows[0];
    return updated ? mapCategoryRow(updated) : null;
  },

  async softDeleteCategory(id, deletedAt, executor = db) {
    await executor
      .update(categories)
      .set({ deletedAt, updatedAt: deletedAt })
      .where(and(eq(categories.id, id), isNull(categories.deletedAt)));
  },
};
