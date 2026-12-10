import type { ListUsersQuery, UserDto, UserSortField } from "@fasticket/shared";
import { and, asc, count, desc, eq, ilike, inArray, isNull, ne, or, type SQL } from "drizzle-orm";
import type { Actor } from "../../shared/auth";
import { type DbExecutor, db } from "../../shared/db/client";
import { divisions, permissions, rolePermissions, roles, users } from "../../shared/db/schema";

export interface UserInsertInput {
  username: string;
  name: string;
  email: string;
  passwordHash: string;
  divisionId: string;
  roleId: string;
}

export interface UserUpdateValues {
  username?: string;
  name?: string;
  email?: string;
  divisionId?: string;
  roleId?: string;
  isActive?: boolean;
  updatedAt: Date;
}

export interface UsersRepository {
  runInTransaction<T>(fn: (tx: DbExecutor) => Promise<T>): Promise<T>;
  listUsers(
    query: Required<Pick<ListUsersQuery, "page" | "pageSize" | "sort" | "order">> &
      Pick<ListUsersQuery, "q" | "roleId" | "divisionId" | "isActive">,
    executor?: DbExecutor,
  ): Promise<{ items: UserDto[]; total: number }>;
  findUserById(id: string, executor?: DbExecutor): Promise<UserDto | null>;
  existsActiveUsername(
    username: string,
    excludeUserId?: string,
    executor?: DbExecutor,
  ): Promise<boolean>;
  existsActiveEmail(email: string, excludeUserId?: string, executor?: DbExecutor): Promise<boolean>;
  findActiveRoleById(
    id: string,
    executor?: DbExecutor,
  ): Promise<{ id: string; name: string } | null>;
  findActiveRoleByName(
    name: string,
    executor?: DbExecutor,
  ): Promise<{ id: string; name: string } | null>;
  insertUser(input: UserInsertInput, executor?: DbExecutor): Promise<string>;
  updateUser(id: string, values: UserUpdateValues, executor?: DbExecutor): Promise<void>;
  softDeleteUser(id: string, deletedAt: Date, executor?: DbExecutor): Promise<void>;
  hasActiveUsersInDivision(divisionId: string, executor?: DbExecutor): Promise<boolean>;
}

const USER_DTO_COLUMNS = {
  id: users.id,
  username: users.username,
  name: users.name,
  email: users.email,
  divisionId: divisions.id,
  divisionName: divisions.name,
  roleId: roles.id,
  roleName: roles.name,
  isActive: users.isActive,
  createdAt: users.createdAt,
  updatedAt: users.updatedAt,
} as const;

interface RawUserRow {
  id: string;
  username: string;
  name: string;
  email: string;
  divisionId: string;
  divisionName: string;
  roleId: string;
  roleName: string;
  isActive: boolean;
  createdAt: Date;
  updatedAt: Date;
}

function mapUserRow(row: RawUserRow): UserDto {
  return {
    id: row.id,
    username: row.username,
    name: row.name,
    email: row.email,
    division: { id: row.divisionId, name: row.divisionName },
    role: { id: row.roleId, name: row.roleName },
    isActive: row.isActive,
    createdAt: row.createdAt.toISOString(),
    updatedAt: row.updatedAt.toISOString(),
  };
}

function buildUserFilters(
  query: Pick<ListUsersQuery, "q" | "roleId" | "divisionId" | "isActive">,
): SQL {
  const conditions: SQL[] = [isNull(users.deletedAt)];
  if (query.q) {
    const pattern = `%${query.q}%`;
    const searchMatch = or(
      ilike(users.username, pattern),
      ilike(users.name, pattern),
      ilike(users.email, pattern),
    );
    if (searchMatch) conditions.push(searchMatch);
  }
  if (query.roleId) conditions.push(eq(users.roleId, query.roleId));
  if (query.divisionId) conditions.push(eq(users.divisionId, query.divisionId));
  if (query.isActive !== undefined) conditions.push(eq(users.isActive, query.isActive));
  return and(...conditions) ?? isNull(users.deletedAt);
}

function resolveSortColumn(sort: UserSortField) {
  if (sort === "username") return users.username;
  if (sort === "name") return users.name;
  return users.createdAt;
}

export async function selectActorByUserId(
  userId: string,
  executor: DbExecutor = db,
): Promise<Actor | null> {
  const userRows = await executor
    .select({
      userId: users.id,
      roleId: roles.id,
      roleName: roles.name,
      divisionId: users.divisionId,
    })
    .from(users)
    .innerJoin(roles, eq(users.roleId, roles.id))
    .where(and(eq(users.id, userId), eq(users.isActive, true), isNull(users.deletedAt)))
    .limit(1);

  const row = userRows[0];
  if (!row) return null;

  const permRows = await executor
    .select({ key: permissions.key })
    .from(rolePermissions)
    .innerJoin(permissions, eq(rolePermissions.permissionId, permissions.id))
    .where(eq(rolePermissions.roleId, row.roleId));

  return {
    userId: row.userId,
    roleId: row.roleId,
    roleName: row.roleName,
    divisionId: row.divisionId,
    permissions: new Set(permRows.map((item) => item.key)),
  };
}

export const drizzleUsersRepository: UsersRepository = {
  runInTransaction(fn) {
    return db.transaction((tx) => fn(tx));
  },

  async listUsers(query, executor = db) {
    const whereClause = buildUserFilters(query);
    const sortColumn = resolveSortColumn(query.sort);
    const orderClause = query.order === "asc" ? asc(sortColumn) : desc(sortColumn);
    const offset = (query.page - 1) * query.pageSize;

    const [rows, totalRows] = await Promise.all([
      executor
        .select(USER_DTO_COLUMNS)
        .from(users)
        .innerJoin(divisions, eq(users.divisionId, divisions.id))
        .innerJoin(roles, eq(users.roleId, roles.id))
        .where(whereClause)
        .orderBy(orderClause)
        .limit(query.pageSize)
        .offset(offset),
      executor.select({ total: count() }).from(users).where(whereClause),
    ]);

    return {
      items: rows.map(mapUserRow),
      total: Number(totalRows[0]?.total ?? 0),
    };
  },

  async findUserById(id, executor = db) {
    const rows = await executor
      .select(USER_DTO_COLUMNS)
      .from(users)
      .innerJoin(divisions, eq(users.divisionId, divisions.id))
      .innerJoin(roles, eq(users.roleId, roles.id))
      .where(and(eq(users.id, id), isNull(users.deletedAt)))
      .limit(1);

    const row = rows[0];
    return row ? mapUserRow(row) : null;
  },

  async existsActiveUsername(username, excludeUserId, executor = db) {
    const conditions: SQL[] = [eq(users.username, username), isNull(users.deletedAt)];
    if (excludeUserId) conditions.push(ne(users.id, excludeUserId));
    const rows = await executor
      .select({ id: users.id })
      .from(users)
      .where(and(...conditions))
      .limit(1);
    return rows.length > 0;
  },

  async existsActiveEmail(email, excludeUserId, executor = db) {
    const conditions: SQL[] = [eq(users.email, email), isNull(users.deletedAt)];
    if (excludeUserId) conditions.push(ne(users.id, excludeUserId));
    const rows = await executor
      .select({ id: users.id })
      .from(users)
      .where(and(...conditions))
      .limit(1);
    return rows.length > 0;
  },

  async findActiveRoleById(id, executor = db) {
    // FOR SHARE serializes role assignment against role soft-deletion (FOR UPDATE).
    const rows = await executor
      .select({ id: roles.id, name: roles.name })
      .from(roles)
      .where(and(eq(roles.id, id), isNull(roles.deletedAt)))
      .for("share")
      .limit(1);
    return rows[0] ?? null;
  },

  async findActiveRoleByName(name, executor = db) {
    const rows = await executor
      .select({ id: roles.id, name: roles.name })
      .from(roles)
      .where(and(eq(roles.name, name), isNull(roles.deletedAt)))
      .for("share")
      .limit(1);
    return rows[0] ?? null;
  },

  async insertUser(input, executor = db) {
    const rows = await executor.insert(users).values(input).returning({ id: users.id });
    const created = rows[0];
    if (!created) throw new Error("Failed to insert user");
    return created.id;
  },

  async updateUser(id, values, executor = db) {
    await executor
      .update(users)
      .set(values)
      .where(and(eq(users.id, id), isNull(users.deletedAt)));
  },

  async softDeleteUser(id, deletedAt, executor = db) {
    await executor
      .update(users)
      .set({ deletedAt, isActive: false, updatedAt: deletedAt })
      .where(and(eq(users.id, id), isNull(users.deletedAt)));
  },

  async hasActiveUsersInDivision(divisionId, executor = db) {
    const rows = await executor
      .select({ id: users.id })
      .from(users)
      .where(and(eq(users.divisionId, divisionId), isNull(users.deletedAt)))
      .limit(1);
    return rows.length > 0;
  },
};

export interface UserSummaryRecord {
  id: string;
  name: string;
  username: string;
}

export async function selectUsersSummaryByIds(
  userIds: readonly string[],
  executor: DbExecutor = db,
): Promise<ReadonlyMap<string, UserSummaryRecord>> {
  const uniqueIds = [...new Set(userIds)];
  if (uniqueIds.length === 0) return new Map();
  const rows = await executor
    .select({ id: users.id, name: users.name, username: users.username })
    .from(users)
    .where(inArray(users.id, uniqueIds));
  return new Map(rows.map((row) => [row.id, row]));
}
