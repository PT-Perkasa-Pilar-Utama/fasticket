import type { ListProjectsQuery, ProjectDto, ProjectSortField } from "@fasticket/shared";
import { and, asc, count, desc, eq, ilike, inArray, isNull, type SQL } from "drizzle-orm";
import { type DbExecutor, db } from "../../shared/db/client";
import { projects } from "../../shared/db/schema";

export interface ProjectInsertValues {
  name: string;
  startDate: string;
  endDate: string | null;
}

export interface ProjectUpdateValues {
  name?: string;
  startDate?: string;
  endDate?: string | null;
  updatedAt: Date;
}

export interface ProjectsRepository {
  runInTransaction<T>(fn: (tx: DbExecutor) => Promise<T>): Promise<T>;
  listProjects(
    query: Required<Pick<ListProjectsQuery, "page" | "pageSize" | "sort" | "order">> &
      Pick<ListProjectsQuery, "q">,
    executor?: DbExecutor,
  ): Promise<{ items: ProjectDto[]; total: number }>;
  findProjectById(id: string, executor?: DbExecutor): Promise<ProjectDto | null>;
  lockActiveProjectForUpdate(id: string, executor?: DbExecutor): Promise<ProjectDto | null>;
  insertProject(values: ProjectInsertValues, executor?: DbExecutor): Promise<ProjectDto>;
  updateProject(
    id: string,
    values: ProjectUpdateValues,
    executor?: DbExecutor,
  ): Promise<ProjectDto | null>;
  softDeleteProject(id: string, deletedAt: Date, executor?: DbExecutor): Promise<void>;
}

interface RawProjectRow {
  id: string;
  name: string;
  startDate: string;
  endDate: string | null;
  createdAt: Date;
  updatedAt: Date;
}

const PROJECT_COLUMNS = {
  id: projects.id,
  name: projects.name,
  startDate: projects.startDate,
  endDate: projects.endDate,
  createdAt: projects.createdAt,
  updatedAt: projects.updatedAt,
} as const;

function mapProjectRow(row: RawProjectRow): ProjectDto {
  return {
    id: row.id,
    name: row.name,
    startDate: row.startDate,
    endDate: row.endDate,
    createdAt: row.createdAt.toISOString(),
    updatedAt: row.updatedAt.toISOString(),
  };
}

function buildProjectFilters(q: string | undefined): SQL {
  const conditions: SQL[] = [isNull(projects.deletedAt)];
  if (q) conditions.push(ilike(projects.name, `%${q}%`));
  return and(...conditions) ?? isNull(projects.deletedAt);
}

function resolveProjectSort(sort: ProjectSortField) {
  if (sort === "name") return projects.name;
  if (sort === "startDate") return projects.startDate;
  return projects.createdAt;
}

export async function selectActiveProjectById(
  id: string,
  executor: DbExecutor = db,
): Promise<{ id: string; name: string } | null> {
  // FOR SHARE serializes ticket creation against project soft-deletion (FOR UPDATE).
  const rows = await executor
    .select({ id: projects.id, name: projects.name })
    .from(projects)
    .where(and(eq(projects.id, id), isNull(projects.deletedAt)))
    .for("share")
    .limit(1);
  return rows[0] ?? null;
}

export async function selectProjectsByIds(
  ids: readonly string[],
  executor: DbExecutor = db,
): Promise<Array<{ id: string; name: string }>> {
  if (ids.length === 0) return [];
  return executor
    .select({ id: projects.id, name: projects.name })
    .from(projects)
    .where(inArray(projects.id, [...ids]));
}

export async function selectActiveProjectOptionsPage(
  page: number,
  pageSize: number,
  executor: DbExecutor = db,
): Promise<{ items: Array<{ id: string; name: string }>; total: number }> {
  const whereClause = isNull(projects.deletedAt);
  const offset = (page - 1) * pageSize;
  const [items, totalRows] = await Promise.all([
    executor
      .select({ id: projects.id, name: projects.name })
      .from(projects)
      .where(whereClause)
      .orderBy(asc(projects.name), asc(projects.id))
      .limit(pageSize)
      .offset(offset),
    executor.select({ total: count() }).from(projects).where(whereClause),
  ]);
  return { items, total: Number(totalRows[0]?.total ?? 0) };
}

export const drizzleProjectsRepository: ProjectsRepository = {
  runInTransaction(fn) {
    return db.transaction((tx) => fn(tx));
  },

  async listProjects(query, executor = db) {
    const whereClause = buildProjectFilters(query.q);
    const sortColumn = resolveProjectSort(query.sort);
    const orderClause = query.order === "asc" ? asc(sortColumn) : desc(sortColumn);
    const offset = (query.page - 1) * query.pageSize;

    const [rows, totalRows] = await Promise.all([
      executor
        .select(PROJECT_COLUMNS)
        .from(projects)
        .where(whereClause)
        .orderBy(orderClause)
        .limit(query.pageSize)
        .offset(offset),
      executor.select({ total: count() }).from(projects).where(whereClause),
    ]);

    return {
      items: rows.map(mapProjectRow),
      total: Number(totalRows[0]?.total ?? 0),
    };
  },

  async findProjectById(id, executor = db) {
    const rows = await executor
      .select(PROJECT_COLUMNS)
      .from(projects)
      .where(and(eq(projects.id, id), isNull(projects.deletedAt)))
      .limit(1);
    const row = rows[0];
    return row ? mapProjectRow(row) : null;
  },

  async lockActiveProjectForUpdate(id, executor = db) {
    const rows = await executor
      .select(PROJECT_COLUMNS)
      .from(projects)
      .where(and(eq(projects.id, id), isNull(projects.deletedAt)))
      .for("update")
      .limit(1);
    const row = rows[0];
    return row ? mapProjectRow(row) : null;
  },

  async insertProject(values, executor = db) {
    const rows = await executor.insert(projects).values(values).returning(PROJECT_COLUMNS);
    const created = rows[0];
    if (!created) throw new Error("Failed to insert project");
    return mapProjectRow(created);
  },

  async updateProject(id, values, executor = db) {
    const rows = await executor
      .update(projects)
      .set(values)
      .where(and(eq(projects.id, id), isNull(projects.deletedAt)))
      .returning(PROJECT_COLUMNS);
    const updated = rows[0];
    return updated ? mapProjectRow(updated) : null;
  },

  async softDeleteProject(id, deletedAt, executor = db) {
    await executor
      .update(projects)
      .set({ deletedAt, updatedAt: deletedAt })
      .where(and(eq(projects.id, id), isNull(projects.deletedAt)));
  },
};
