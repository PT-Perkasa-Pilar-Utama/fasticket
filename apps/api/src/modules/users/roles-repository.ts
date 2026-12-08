import type { ListRolesQuery, RoleDto, RoleSortField } from "@fasticket/shared";
import { and, asc, count, desc, eq, ilike, inArray, isNull, ne, type SQL } from "drizzle-orm";
import { type DbExecutor, db } from "../../shared/db/client";
import { permissions, rolePermissions, roles, users } from "../../shared/db/schema";

export interface PermissionRow {
  id: string;
  key: string;
  module: string;
  action: string;
}

export interface RolesRepository {
  runInTransaction<T>(fn: (tx: DbExecutor) => Promise<T>): Promise<T>;
  listRoles(
    query: Required<Pick<ListRolesQuery, "page" | "pageSize" | "sort" | "order">> &
      Pick<ListRolesQuery, "q">,
    executor?: DbExecutor,
  ): Promise<{ items: RoleDto[]; total: number }>;
  findRoleById(id: string, executor?: DbExecutor): Promise<RoleDto | null>;
  lockActiveRoleForDelete(
    id: string,
    executor?: DbExecutor,
  ): Promise<{ id: string; name: string; isSystem: boolean } | null>;
  countActiveUsersByRoleId(roleId: string, executor?: DbExecutor): Promise<number>;
  existsActiveRoleName(
    name: string,
    excludeRoleId?: string,
    executor?: DbExecutor,
  ): Promise<boolean>;
  listAllPermissions(executor?: DbExecutor): Promise<PermissionRow[]>;
  findPermissionsByKeys(keys: readonly string[], executor?: DbExecutor): Promise<PermissionRow[]>;
  insertRole(
    input: { name: string; description: string | null },
    executor?: DbExecutor,
  ): Promise<string>;
  updateRole(
    id: string,
    values: { name?: string; description?: string | null; updatedAt: Date },
    executor?: DbExecutor,
  ): Promise<void>;
  softDeleteRole(id: string, deletedAt: Date, executor?: DbExecutor): Promise<void>;
  replaceRolePermissions(
    roleId: string,
    permissionIds: readonly string[],
    executor?: DbExecutor,
  ): Promise<void>;
  findActiveUserIdsByRoleId(roleId: string, executor?: DbExecutor): Promise<string[]>;
}

interface RawRoleRow {
  id: string;
  name: string;
  description: string | null;
  isSystem: boolean;
  createdAt: Date;
  updatedAt: Date;
}

async function hydrateRoleDtos(
  roleRows: readonly RawRoleRow[],
  executor: DbExecutor,
): Promise<RoleDto[]> {
  if (roleRows.length === 0) return [];
  const roleIds = roleRows.map((r) => r.id);

  const [permRows, userCountRows] = await Promise.all([
    executor
      .select({ roleId: rolePermissions.roleId, key: permissions.key })
      .from(rolePermissions)
      .innerJoin(permissions, eq(rolePermissions.permissionId, permissions.id))
      .where(inArray(rolePermissions.roleId, roleIds)),
    executor
      .select({ roleId: users.roleId, total: count() })
      .from(users)
      .where(and(inArray(users.roleId, roleIds), isNull(users.deletedAt)))
      .groupBy(users.roleId),
  ]);

  const permsByRole = new Map<string, string[]>();
  for (const row of permRows) {
    const existing = permsByRole.get(row.roleId) ?? [];
    existing.push(row.key);
    permsByRole.set(row.roleId, existing);
  }

  const countByRole = new Map<string, number>();
  for (const row of userCountRows) {
    countByRole.set(row.roleId, Number(row.total));
  }

  return roleRows.map((row) => ({
    id: row.id,
    name: row.name,
    description: row.description,
    isSystem: row.isSystem,
    permissionKeys: permsByRole.get(row.id) ?? [],
    userCount: countByRole.get(row.id) ?? 0,
    createdAt: row.createdAt.toISOString(),
    updatedAt: row.updatedAt.toISOString(),
  }));
}

function buildRoleFilters(q: string | undefined): SQL {
  const conditions: SQL[] = [isNull(roles.deletedAt)];
  if (q) conditions.push(ilike(roles.name, `%${q}%`));
  return and(...conditions) ?? isNull(roles.deletedAt);
}

function resolveRoleSort(sort: RoleSortField) {
  return sort === "name" ? roles.name : roles.createdAt;
}

const ROLE_COLUMNS = {
  id: roles.id,
  name: roles.name,
  description: roles.description,
  isSystem: roles.isSystem,
  createdAt: roles.createdAt,
  updatedAt: roles.updatedAt,
} as const;

export const drizzleRolesRepository: RolesRepository = {
  runInTransaction(fn) {
    return db.transaction((tx) => fn(tx));
  },

  async listRoles(query, executor = db) {
    const whereClause = buildRoleFilters(query.q);
    const sortColumn = resolveRoleSort(query.sort);
    const orderClause = query.order === "asc" ? asc(sortColumn) : desc(sortColumn);
    const offset = (query.page - 1) * query.pageSize;

    const [rows, totalRows] = await Promise.all([
      executor
        .select(ROLE_COLUMNS)
        .from(roles)
        .where(whereClause)
        .orderBy(orderClause)
        .limit(query.pageSize)
        .offset(offset),
      executor.select({ total: count() }).from(roles).where(whereClause),
    ]);

    return {
      items: await hydrateRoleDtos(rows, executor),
      total: Number(totalRows[0]?.total ?? 0),
    };
  },

  async findRoleById(id, executor = db) {
    const rows = await executor
      .select(ROLE_COLUMNS)
      .from(roles)
      .where(and(eq(roles.id, id), isNull(roles.deletedAt)))
      .limit(1);

    if (rows.length === 0) return null;
    const hydrated = await hydrateRoleDtos(rows, executor);
    return hydrated[0] ?? null;
  },

  async lockActiveRoleForDelete(id, executor = db) {
    const rows = await executor
      .select({ id: roles.id, name: roles.name, isSystem: roles.isSystem })
      .from(roles)
      .where(and(eq(roles.id, id), isNull(roles.deletedAt)))
      .for("update")
      .limit(1);
    return rows[0] ?? null;
  },

  async countActiveUsersByRoleId(roleId, executor = db) {
    const rows = await executor
      .select({ total: count() })
      .from(users)
      .where(and(eq(users.roleId, roleId), isNull(users.deletedAt)));
    return Number(rows[0]?.total ?? 0);
  },

  async existsActiveRoleName(name, excludeRoleId, executor = db) {
    const conditions: SQL[] = [eq(roles.name, name), isNull(roles.deletedAt)];
    if (excludeRoleId) conditions.push(ne(roles.id, excludeRoleId));
    const rows = await executor
      .select({ id: roles.id })
      .from(roles)
      .where(and(...conditions))
      .limit(1);
    return rows.length > 0;
  },

  async listAllPermissions(executor = db) {
    return executor
      .select({
        id: permissions.id,
        key: permissions.key,
        module: permissions.module,
        action: permissions.action,
      })
      .from(permissions);
  },

  async findPermissionsByKeys(keys, executor = db) {
    if (keys.length === 0) return [];
    return executor
      .select({
        id: permissions.id,
        key: permissions.key,
        module: permissions.module,
        action: permissions.action,
      })
      .from(permissions)
      .where(inArray(permissions.key, [...keys]));
  },

  async insertRole(input, executor = db) {
    const rows = await executor
      .insert(roles)
      .values({ name: input.name, description: input.description, isSystem: false })
      .returning({ id: roles.id });
    const created = rows[0];
    if (!created) throw new Error("Failed to insert role");
    return created.id;
  },

  async updateRole(id, values, executor = db) {
    await executor
      .update(roles)
      .set(values)
      .where(and(eq(roles.id, id), isNull(roles.deletedAt)));
  },

  async softDeleteRole(id, deletedAt, executor = db) {
    await executor
      .update(roles)
      .set({ deletedAt, updatedAt: deletedAt })
      .where(and(eq(roles.id, id), isNull(roles.deletedAt)));
  },

  async replaceRolePermissions(roleId, permissionIds, executor = db) {
    await executor.delete(rolePermissions).where(eq(rolePermissions.roleId, roleId));
    if (permissionIds.length === 0) return;
    await executor
      .insert(rolePermissions)
      .values(permissionIds.map((permissionId) => ({ roleId, permissionId })));
  },

  async findActiveUserIdsByRoleId(roleId, executor = db) {
    const rows = await executor
      .select({ id: users.id })
      .from(users)
      .where(and(eq(users.roleId, roleId), isNull(users.deletedAt)));
    return rows.map((row) => row.id);
  },
};
