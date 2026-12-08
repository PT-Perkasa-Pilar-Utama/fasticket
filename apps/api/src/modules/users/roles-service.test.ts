import { describe, expect, it } from "bun:test";
import {
  ALL_PERMISSIONS,
  ERROR_CODES,
  type PermissionGroupDto,
  type RoleDto,
} from "@fasticket/shared";
import { Elysia } from "elysia";
import type { Actor } from "../../shared/auth";
import { buildErrorResponse } from "../../shared/error-handler";
import { createRequestId } from "../../shared/http";
import type { RecordAuditInput } from "../audit/service";
import type { PermissionRow, RolesRepository } from "./roles-repository";
import { createRolesRoutes } from "./roles-routes";
import { createRolesService } from "./roles-service";

const ADMIN_ID = "11111111-1111-4111-8111-111111111111";
const SYSTEM_USER_ROLE_ID = "22222222-2222-4222-8222-222222222222";
const ALLOWED_ORIGIN = "http://localhost:5173";

interface StoredRole {
  id: string;
  name: string;
  description: string | null;
  isSystem: boolean;
  permissionIds: string[];
  userIds: string[];
  createdAt: Date;
  updatedAt: Date;
  deletedAt: Date | null;
}

function createRolesTestHarness() {
  const permissionsList: PermissionRow[] = ALL_PERMISSIONS.map((key, idx) => {
    const [module, action] = key.split(".");
    return {
      id: `77777777-7777-4777-8777-${String(idx + 1).padStart(12, "0")}`,
      key,
      module: module ?? "",
      action: action ?? "",
    };
  });
  const keyById = new Map(permissionsList.map((p) => [p.id, p.key]));

  const rolesStore = new Map<string, StoredRole>([
    [
      SYSTEM_USER_ROLE_ID,
      {
        id: SYSTEM_USER_ROLE_ID,
        name: "User",
        description: "User (seeded)",
        isSystem: true,
        permissionIds: permissionsList
          .filter((p) => p.key === "ticket.create" || p.key === "ticket.read")
          .map((p) => p.id),
        userIds: ["aaaaaaaa-aaaa-4aaa-8aaa-aaaaaaaaaaaa"],
        createdAt: new Date("2026-01-01T00:00:00.000Z"),
        updatedAt: new Date("2026-01-01T00:00:00.000Z"),
        deletedAt: null,
      },
    ],
  ]);

  const revokedUserBatches: string[][] = [];
  const auditEvents: RecordAuditInput[] = [];
  const emittedEvents: Array<{ roleId: string; permissionKeys: readonly string[] }> = [];
  let seq = 1;

  const toDto = (row: StoredRole): RoleDto => ({
    id: row.id,
    name: row.name,
    description: row.description,
    isSystem: row.isSystem,
    permissionKeys: row.permissionIds.map((id) => keyById.get(id) ?? ""),
    userCount: row.userIds.length,
    createdAt: row.createdAt.toISOString(),
    updatedAt: row.updatedAt.toISOString(),
  });

  const repository: RolesRepository = {
    async runInTransaction(fn) {
      return fn({} as never);
    },
    async listRoles(query) {
      let rows = [...rolesStore.values()].filter((r) => r.deletedAt === null);
      if (query.q) {
        const needle = query.q.toLowerCase();
        rows = rows.filter((r) => r.name.toLowerCase().includes(needle));
      }
      const start = (query.page - 1) * query.pageSize;
      return {
        items: rows.slice(start, start + query.pageSize).map(toDto),
        total: rows.length,
      };
    },
    async findRoleById(id) {
      const row = rolesStore.get(id);
      return row && row.deletedAt === null ? toDto(row) : null;
    },
    async lockActiveRoleForDelete(id) {
      const row = rolesStore.get(id);
      if (!row || row.deletedAt !== null) return null;
      return { id: row.id, name: row.name, isSystem: row.isSystem };
    },
    async countActiveUsersByRoleId(roleId) {
      return rolesStore.get(roleId)?.userIds.length ?? 0;
    },
    async existsActiveRoleName(name, excludeRoleId) {
      return [...rolesStore.values()].some(
        (r) => r.deletedAt === null && r.name === name && r.id !== excludeRoleId,
      );
    },
    async listAllPermissions() {
      return permissionsList;
    },
    async findPermissionsByKeys(keys) {
      const set = new Set(keys);
      return permissionsList.filter((p) => set.has(p.key));
    },
    async insertRole(input) {
      const id = `88888888-8888-4888-8888-${String(seq++).padStart(12, "0")}`;
      const now = new Date();
      rolesStore.set(id, {
        id,
        name: input.name,
        description: input.description,
        isSystem: false,
        permissionIds: [],
        userIds: [],
        createdAt: now,
        updatedAt: now,
        deletedAt: null,
      });
      return id;
    },
    async updateRole(id, values) {
      const row = rolesStore.get(id);
      if (!row || row.deletedAt !== null) return;
      rolesStore.set(id, {
        ...row,
        ...(values.name !== undefined ? { name: values.name } : {}),
        ...(values.description !== undefined ? { description: values.description } : {}),
        updatedAt: values.updatedAt,
      });
    },
    async softDeleteRole(id, deletedAt) {
      const row = rolesStore.get(id);
      if (!row || row.deletedAt !== null) return;
      rolesStore.set(id, { ...row, deletedAt, updatedAt: deletedAt });
    },
    async replaceRolePermissions(roleId, permissionIds) {
      const row = rolesStore.get(roleId);
      if (!row) return;
      rolesStore.set(roleId, { ...row, permissionIds: [...permissionIds] });
    },
    async findActiveUserIdsByRoleId(roleId) {
      return rolesStore.get(roleId)?.userIds ?? [];
    },
  };

  const service = createRolesService({
    repository,
    revokeSessionsForUsers: async (userIds) => {
      revokedUserBatches.push([...userIds]);
    },
    recordAudit: async (event) => {
      auditEvents.push(event);
    },
    emitPermissionsChanged: async (roleId, permissionKeys) => {
      emittedEvents.push({ roleId, permissionKeys });
    },
  });

  const adminActor: Actor = {
    userId: ADMIN_ID,
    roleId: "99999999-9999-4999-8999-999999999999",
    roleName: "Admin",
    divisionId: "33333333-3333-4333-8333-333333333333",
    permissions: new Set([
      "role.read",
      "role.create",
      "role.update",
      "role.delete",
      "role.assign_permission",
    ]),
  };

  const testApp = new Elysia()
    .derive({ as: "global" }, ({ set }) => {
      const requestId = createRequestId();
      set.headers["x-request-id"] = requestId;
      return { requestId };
    })
    .onError({ as: "global" }, ({ code, error, set, requestId }) => {
      const mapped = buildErrorResponse(code, error, requestId ?? createRequestId());
      set.status = mapped.status;
      return mapped.body;
    })
    .use(
      createRolesRoutes(service, async (token) => (token === "admin-token" ? adminActor : null)),
    );

  return { testApp, rolesStore, revokedUserBatches, auditEvents, emittedEvents };
}

function headers(includeOrigin = true): Record<string, string> {
  return {
    cookie: "ft_session=admin-token",
    "content-type": "application/json",
    ...(includeOrigin ? { origin: ALLOWED_ORIGIN } : {}),
  };
}

describe("US-02 Roles and Permissions API", () => {
  it("lists roles with permissionKeys and userCount (AC-02.01)", async () => {
    const { testApp } = createRolesTestHarness();
    const res = await testApp.handle(
      new Request("http://localhost/api/v1/roles", { headers: headers(false) }),
    );
    expect(res.status).toBe(200);
    const body = (await res.json()) as { data: RoleDto[]; meta: { total: number } };
    expect(body.meta.total).toBe(1);
    expect(body.data[0]?.name).toBe("User");
    expect(body.data[0]?.userCount).toBe(1);
  });

  it("lists grouped permissions for the checkbox matrix (AC-02.03, AC-02.06)", async () => {
    const { testApp } = createRolesTestHarness();
    const res = await testApp.handle(
      new Request("http://localhost/api/v1/permissions", { headers: headers(false) }),
    );
    expect(res.status).toBe(200);
    const body = (await res.json()) as { data: PermissionGroupDto[] };
    const ticketGroup = body.data.find((g) => g.module === "ticket");
    expect(ticketGroup?.actions).toEqual([
      "create",
      "read",
      "update",
      "delete",
      "assign_member",
      "set_priority",
    ]);
  });

  it("creates a custom role with permissions and audits role.created (AC-02.02, AC-02.04)", async () => {
    const { testApp, auditEvents } = createRolesTestHarness();
    const res = await testApp.handle(
      new Request("http://localhost/api/v1/roles", {
        method: "POST",
        headers: headers(),
        body: JSON.stringify({
          name: "Head of Sales",
          description: "Head of sales",
          permissionKeys: [
            "ticket.create",
            "ticket.read",
            "ticket.update",
            "ticket.delete",
            "role.read",
            "user.read",
          ],
        }),
      }),
    );
    expect(res.status).toBe(201);
    const body = (await res.json()) as { data: RoleDto };
    expect(body.data.name).toBe("Head of Sales");
    expect(body.data.permissionKeys).toContain("ticket.read");
    expect(auditEvents[0]?.action).toBe("role.created");
  });

  it("rejects unknown permission keys with VALIDATION_ERROR (AC-02.04)", async () => {
    const { testApp } = createRolesTestHarness();
    const res = await testApp.handle(
      new Request("http://localhost/api/v1/roles", {
        method: "POST",
        headers: headers(),
        body: JSON.stringify({
          name: "Invalid Perms Role",
          permissionKeys: ["ticket.fly_to_moon"],
        }),
      }),
    );
    expect(res.status).toBe(422);
    const body = (await res.json()) as { error: { code: string } };
    expect(body.error.code).toBe(ERROR_CODES.VALIDATION_ERROR);
  });

  it("reads role details and replaces permission matrix while revoking sessions (AC-02.05, AC-02.07, AC-02.12)", async () => {
    const { testApp, revokedUserBatches, auditEvents, emittedEvents } = createRolesTestHarness();

    const getRes = await testApp.handle(
      new Request(`http://localhost/api/v1/roles/${SYSTEM_USER_ROLE_ID}`, {
        headers: headers(false),
      }),
    );
    expect(getRes.status).toBe(200);

    const putRes = await testApp.handle(
      new Request(`http://localhost/api/v1/roles/${SYSTEM_USER_ROLE_ID}/permissions`, {
        method: "PUT",
        headers: headers(),
        body: JSON.stringify({ permissionKeys: ["ticket.read", "ticket.assign_member"] }),
      }),
    );
    expect(putRes.status).toBe(200);
    const body = (await putRes.json()) as { data: RoleDto };
    expect(body.data.permissionKeys).toEqual(["ticket.read", "ticket.assign_member"]);
    expect(revokedUserBatches[0]).toEqual(["aaaaaaaa-aaaa-4aaa-8aaa-aaaaaaaaaaaa"]);
    expect(auditEvents.some((e) => e.action === "role.permissions_changed")).toBe(true);
    expect(emittedEvents).toHaveLength(1);
  });

  it("locks system role names but allows updating description (AC-02.05, AC-02.07)", async () => {
    const { testApp } = createRolesTestHarness();

    const renameRes = await testApp.handle(
      new Request(`http://localhost/api/v1/roles/${SYSTEM_USER_ROLE_ID}`, {
        method: "PATCH",
        headers: headers(),
        body: JSON.stringify({ name: "Renamed System" }),
      }),
    );
    expect(renameRes.status).toBe(409);
    const errBody = (await renameRes.json()) as { error: { code: string } };
    expect(errBody.error.code).toBe(ERROR_CODES.SYSTEM_ROLE);

    const descRes = await testApp.handle(
      new Request(`http://localhost/api/v1/roles/${SYSTEM_USER_ROLE_ID}`, {
        method: "PATCH",
        headers: headers(),
        body: JSON.stringify({ description: "Updated system role description" }),
      }),
    );
    expect(descRes.status).toBe(200);
  });

  it("blocks deleting system roles and roles in use, but soft-deletes unused custom roles (AC-02.09, AC-02.10)", async () => {
    const { testApp, rolesStore, auditEvents } = createRolesTestHarness();

    const sysDel = await testApp.handle(
      new Request(`http://localhost/api/v1/roles/${SYSTEM_USER_ROLE_ID}`, {
        method: "DELETE",
        headers: headers(),
      }),
    );
    expect(sysDel.status).toBe(409);
    expect(((await sysDel.json()) as { error: { code: string } }).error.code).toBe(
      ERROR_CODES.SYSTEM_ROLE,
    );

    const createRes = await testApp.handle(
      new Request("http://localhost/api/v1/roles", {
        method: "POST",
        headers: headers(),
        body: JSON.stringify({ name: "Temp Role", permissionKeys: ["ticket.read"] }),
      }),
    );
    const created = ((await createRes.json()) as { data: RoleDto }).data;

    const stored = rolesStore.get(created.id);
    if (stored) stored.userIds.push("bbbbbbbb-bbbb-4bbb-8bbb-bbbbbbbbbbbb");
    const inUseDel = await testApp.handle(
      new Request(`http://localhost/api/v1/roles/${created.id}`, {
        method: "DELETE",
        headers: headers(),
      }),
    );
    expect(inUseDel.status).toBe(409);
    expect(((await inUseDel.json()) as { error: { code: string } }).error.code).toBe(
      ERROR_CODES.ROLE_IN_USE,
    );

    if (stored) stored.userIds.length = 0;
    const okDel = await testApp.handle(
      new Request(`http://localhost/api/v1/roles/${created.id}`, {
        method: "DELETE",
        headers: headers(),
      }),
    );
    expect(okDel.status).toBe(204);
    expect(auditEvents.some((e) => e.action === "role.deleted")).toBe(true);
  });
});
