import {
  type ApiCollection,
  buildPaginationMeta,
  type CreateRoleInput,
  DEFAULT_PAGE,
  DEFAULT_PAGE_SIZE,
  ERROR_CODES,
  type ListRolesQuery,
  PERMISSION_MODULES,
  type PermissionGroupDto,
  type RoleDto,
  type SetRolePermissionsInput,
  type UpdateRoleInput,
} from "@fasticket/shared";
import type { Actor } from "../../shared/auth";
import type { DbExecutor } from "../../shared/db/client";
import { DomainError, getPgErrorInfo, notFoundError, validationError } from "../../shared/errors";
import { emitDomainEvent } from "../../shared/events";
import type { RequestMeta } from "../../shared/http";
import { type RecordAuditInput, recordAudit } from "../audit/service";
import { revokeSessionsForUsers } from "../identity/service";
import { drizzleRolesRepository, type RolesRepository } from "./roles-repository";

const PG_UNIQUE_VIOLATION = "23505";

export interface RolesServiceDeps {
  repository: RolesRepository;
  revokeSessionsForUsers: (userIds: readonly string[], tx?: DbExecutor) => Promise<void>;
  recordAudit: (input: RecordAuditInput, tx?: DbExecutor) => Promise<void>;
  emitPermissionsChanged: (roleId: string, permissionKeys: readonly string[]) => Promise<void>;
}

export interface RolesService {
  listRoles(query: ListRolesQuery): Promise<ApiCollection<RoleDto>>;
  getRoleById(id: string): Promise<RoleDto>;
  createRole(actor: Actor, input: CreateRoleInput, meta: RequestMeta): Promise<RoleDto>;
  updateRole(actor: Actor, id: string, input: UpdateRoleInput, meta: RequestMeta): Promise<RoleDto>;
  deleteRole(actor: Actor, id: string, meta: RequestMeta): Promise<void>;
  setRolePermissions(
    actor: Actor,
    id: string,
    input: SetRolePermissionsInput,
    meta: RequestMeta,
  ): Promise<RoleDto>;
  listPermissions(): Promise<PermissionGroupDto[]>;
}

function mapRoleUniqueViolation(error: unknown): never {
  const pgInfo = getPgErrorInfo(error);
  if (pgInfo?.code === PG_UNIQUE_VIOLATION) {
    throw new DomainError(ERROR_CODES.CONFLICT, 409, "Nama role sudah digunakan.");
  }
  throw error;
}

async function resolvePermissionIds(
  repository: RolesRepository,
  rawKeys: readonly string[],
): Promise<{ uniqueKeys: string[]; permissionIds: string[] }> {
  const uniqueKeys = [...new Set(rawKeys)];
  if (uniqueKeys.length === 0) return { uniqueKeys: [], permissionIds: [] };

  const found = await repository.findPermissionsByKeys(uniqueKeys);
  const idByKey = new Map(found.map((item) => [item.key, item.id]));
  const unknownKeys = uniqueKeys.filter((key) => !idByKey.has(key));

  if (unknownKeys.length > 0) {
    throw validationError("Permission key tidak dikenal.", [
      { field: "permissionKeys", message: `Unknown permission keys: ${unknownKeys.join(", ")}` },
    ]);
  }

  return {
    uniqueKeys,
    permissionIds: uniqueKeys.map((key) => idByKey.get(key) ?? ""),
  };
}

function groupPermissionsByModule(
  rows: ReadonlyArray<{ module: string; action: string }>,
): PermissionGroupDto[] {
  const actionsByModule = new Map<string, Set<string>>();
  for (const row of rows) {
    const existing = actionsByModule.get(row.module) ?? new Set<string>();
    existing.add(row.action);
    actionsByModule.set(row.module, existing);
  }

  const orderedModules = Object.keys(PERMISSION_MODULES);
  const groups: PermissionGroupDto[] = [];
  for (const moduleName of orderedModules) {
    const allowed = actionsByModule.get(moduleName);
    if (!allowed) continue;
    const canonicalActions = PERMISSION_MODULES[moduleName as keyof typeof PERMISSION_MODULES];
    const actions = canonicalActions.filter((action) => allowed.has(action));
    groups.push({ module: moduleName, actions });
  }
  return groups;
}

async function validateRoleUpdate(
  repository: RolesRepository,
  existing: RoleDto,
  input: UpdateRoleInput,
): Promise<void> {
  if (existing.isSystem && input.name !== undefined && input.name !== existing.name) {
    throw new DomainError(ERROR_CODES.SYSTEM_ROLE, 409, "Nama role sistem tidak dapat diubah.");
  }
  if (input.name && (await repository.existsActiveRoleName(input.name, existing.id))) {
    throw new DomainError(ERROR_CODES.CONFLICT, 409, "Nama role sudah digunakan.");
  }
}

export function createRolesService(deps: RolesServiceDeps): RolesService {
  return {
    async listRoles(query) {
      const page = query.page ?? DEFAULT_PAGE;
      const pageSize = query.pageSize ?? DEFAULT_PAGE_SIZE;
      const sort = query.sort ?? "createdAt";
      const order = query.order ?? "desc";

      const result = await deps.repository.listRoles({
        q: query.q,
        page,
        pageSize,
        sort,
        order,
      });

      return {
        data: result.items,
        meta: buildPaginationMeta(page, pageSize, result.total),
      };
    },

    async getRoleById(id) {
      const role = await deps.repository.findRoleById(id);
      if (!role) throw notFoundError("Role tidak ditemukan.");
      return role;
    },

    async createRole(actor, input, meta) {
      if (await deps.repository.existsActiveRoleName(input.name)) {
        throw new DomainError(ERROR_CODES.CONFLICT, 409, "Nama role sudah digunakan.");
      }

      const { uniqueKeys, permissionIds } = await resolvePermissionIds(
        deps.repository,
        input.permissionKeys,
      );

      try {
        const createdId = await deps.repository.runInTransaction(async (tx) => {
          const roleId = await deps.repository.insertRole(
            { name: input.name, description: input.description ?? null },
            tx,
          );
          await deps.repository.replaceRolePermissions(roleId, permissionIds, tx);
          await deps.recordAudit(
            {
              actorUserId: actor.userId,
              action: "role.created",
              entityType: "role",
              entityId: roleId,
              metadata: { name: input.name, permissionKeys: uniqueKeys },
              ipAddress: meta.ipAddress,
              userAgent: meta.userAgent,
            },
            tx,
          );
          return roleId;
        });

        const created = await deps.repository.findRoleById(createdId);
        if (!created) throw notFoundError("Role tidak ditemukan.");
        return created;
      } catch (error) {
        mapRoleUniqueViolation(error);
      }
    },

    async updateRole(actor, id, input, meta) {
      const existing = await deps.repository.findRoleById(id);
      if (!existing) throw notFoundError("Role tidak ditemukan.");

      await validateRoleUpdate(deps.repository, existing, input);

      try {
        await deps.repository.runInTransaction(async (tx) => {
          await deps.repository.updateRole(id, { ...input, updatedAt: new Date() }, tx);
          await deps.recordAudit(
            {
              actorUserId: actor.userId,
              action: "role.updated",
              entityType: "role",
              entityId: id,
              metadata: { changedFields: Object.keys(input) },
              ipAddress: meta.ipAddress,
              userAgent: meta.userAgent,
            },
            tx,
          );
        });

        const updated = await deps.repository.findRoleById(id);
        if (!updated) throw notFoundError("Role tidak ditemukan.");
        return updated;
      } catch (error) {
        mapRoleUniqueViolation(error);
      }
    },

    async deleteRole(actor, id, meta) {
      await deps.repository.runInTransaction(async (tx) => {
        // Lock the role row FOR UPDATE so concurrent user role assignments
        // (which acquire FOR SHARE) cannot commit against an archived role.
        const existing = await deps.repository.lockActiveRoleForDelete(id, tx);
        if (!existing) throw notFoundError("Role tidak ditemukan.");
        if (existing.isSystem) {
          throw new DomainError(ERROR_CODES.SYSTEM_ROLE, 409, "Role sistem tidak dapat dihapus.");
        }
        const activeUserCount = await deps.repository.countActiveUsersByRoleId(id, tx);
        if (activeUserCount > 0) {
          throw new DomainError(
            ERROR_CODES.ROLE_IN_USE,
            409,
            "Role tidak dapat dihapus karena masih digunakan pengguna.",
          );
        }
        await deps.repository.softDeleteRole(id, new Date(), tx);
        await deps.recordAudit(
          {
            actorUserId: actor.userId,
            action: "role.deleted",
            entityType: "role",
            entityId: id,
            metadata: { name: existing.name },
            ipAddress: meta.ipAddress,
            userAgent: meta.userAgent,
          },
          tx,
        );
      });
    },

    async setRolePermissions(actor, id, input, meta) {
      const existing = await deps.repository.findRoleById(id);
      if (!existing) throw notFoundError("Role tidak ditemukan.");

      const { uniqueKeys, permissionIds } = await resolvePermissionIds(
        deps.repository,
        input.permissionKeys,
      );

      await deps.repository.runInTransaction(async (tx) => {
        await deps.repository.replaceRolePermissions(id, permissionIds, tx);
        const affectedUserIds = await deps.repository.findActiveUserIdsByRoleId(id, tx);
        await deps.revokeSessionsForUsers(affectedUserIds, tx);
        await deps.recordAudit(
          {
            actorUserId: actor.userId,
            action: "role.permissions_changed",
            entityType: "role",
            entityId: id,
            metadata: { permissionKeys: uniqueKeys },
            ipAddress: meta.ipAddress,
            userAgent: meta.userAgent,
          },
          tx,
        );
      });

      await deps.emitPermissionsChanged(id, uniqueKeys);

      const updated = await deps.repository.findRoleById(id);
      if (!updated) throw notFoundError("Role tidak ditemukan.");
      return updated;
    },

    async listPermissions() {
      const rows = await deps.repository.listAllPermissions();
      return groupPermissionsByModule(rows);
    },
  };
}

export const rolesService: RolesService = createRolesService({
  repository: drizzleRolesRepository,
  revokeSessionsForUsers,
  recordAudit,
  emitPermissionsChanged: async (roleId, permissionKeys) => {
    await emitDomainEvent({
      type: "role.permissions_changed",
      payload: { roleId, permissionKeys },
      occurredAt: new Date(),
    });
  },
});
