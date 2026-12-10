import type { AuthMeDto, UserDto } from "@fasticket/shared";
import { and, eq, isNull, sql } from "drizzle-orm";
import { type DbExecutor, db } from "../../shared/db/client";
import { divisions, permissions, rolePermissions, roles, users } from "../../shared/db/schema";

export interface UserCredentialRecord {
  user: UserDto;
  passwordHash: string;
  permissions: string[];
}

export interface ActiveUserEmailRecord {
  id: string;
  email: string;
  name: string;
}

async function selectPermissionKeysForRole(
  roleId: string,
  executor: DbExecutor,
): Promise<string[]> {
  const rows = await executor
    .select({ key: permissions.key })
    .from(rolePermissions)
    .innerJoin(permissions, eq(rolePermissions.permissionId, permissions.id))
    .where(eq(rolePermissions.roleId, roleId));

  return rows.map((row) => row.key);
}

export async function getCredentialByUsername(
  username: string,
  executor: DbExecutor = db,
): Promise<UserCredentialRecord | null> {
  const rows = await executor
    .select({
      id: users.id,
      username: users.username,
      name: users.name,
      email: users.email,
      passwordHash: users.passwordHash,
      divisionId: divisions.id,
      divisionName: divisions.name,
      roleId: roles.id,
      roleName: roles.name,
      isActive: users.isActive,
      createdAt: users.createdAt,
      updatedAt: users.updatedAt,
    })
    .from(users)
    .innerJoin(divisions, eq(users.divisionId, divisions.id))
    .innerJoin(roles, eq(users.roleId, roles.id))
    .where(and(eq(users.username, username), eq(users.isActive, true), isNull(users.deletedAt)))
    .limit(1);

  const row = rows[0];
  if (!row) return null;

  const permissionKeys = await selectPermissionKeysForRole(row.roleId, executor);
  return {
    user: {
      id: row.id,
      username: row.username,
      name: row.name,
      email: row.email,
      division: { id: row.divisionId, name: row.divisionName },
      role: { id: row.roleId, name: row.roleName },
      isActive: row.isActive,
      createdAt: row.createdAt.toISOString(),
      updatedAt: row.updatedAt.toISOString(),
    },
    passwordHash: row.passwordHash,
    permissions: permissionKeys,
  };
}

export async function getAuthMeByUserId(
  userId: string,
  executor: DbExecutor = db,
): Promise<AuthMeDto | null> {
  const rows = await executor
    .select({
      id: users.id,
      username: users.username,
      name: users.name,
      email: users.email,
      divisionId: divisions.id,
      divisionName: divisions.name,
      roleId: roles.id,
      roleName: roles.name,
    })
    .from(users)
    .innerJoin(divisions, eq(users.divisionId, divisions.id))
    .innerJoin(roles, eq(users.roleId, roles.id))
    .where(and(eq(users.id, userId), eq(users.isActive, true), isNull(users.deletedAt)))
    .limit(1);

  const row = rows[0];
  if (!row) return null;

  const permissionKeys = await selectPermissionKeysForRole(row.roleId, executor);
  return {
    id: row.id,
    username: row.username,
    name: row.name,
    email: row.email,
    role: { id: row.roleId, name: row.roleName },
    division: { id: row.divisionId, name: row.divisionName },
    permissions: permissionKeys,
  };
}

export async function findActiveUserByEmail(
  email: string,
  executor: DbExecutor = db,
): Promise<ActiveUserEmailRecord | null> {
  const normalized = email.trim().toLowerCase();
  const rows = await executor
    .select({
      id: users.id,
      email: users.email,
      name: users.name,
    })
    .from(users)
    .where(
      and(
        eq(sql`lower(${users.email})`, normalized),
        eq(users.isActive, true),
        isNull(users.deletedAt),
      ),
    )
    .limit(1);

  return rows[0] ?? null;
}

export async function updateActiveUserPasswordHash(
  userId: string,
  passwordHash: string,
  updatedAt: Date,
  executor: DbExecutor = db,
): Promise<boolean> {
  const rows = await executor
    .update(users)
    .set({ passwordHash, updatedAt })
    .where(and(eq(users.id, userId), eq(users.isActive, true), isNull(users.deletedAt)))
    .returning({ id: users.id });

  return rows.length > 0;
}
