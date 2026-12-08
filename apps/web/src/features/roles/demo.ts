import { ALL_PERMISSIONS, PERMISSION_MODULES } from "@fasticket/shared";
import { Type } from "@sinclair/typebox";
import { Value } from "@sinclair/typebox/value";
import { type DemoHandler, failure, json } from "../../lib/demo";
import { type Role, RoleInput } from "./api";

let roles: Role[] = [
  {
    id: "user",
    name: "User",
    description: "Accesses assigned features and resources.",
    permissionKeys: ["ticket.create", "ticket.read"],
    isSystem: true,
    userCount: 1,
    createdAt: "2026-12-07",
  },
  {
    id: "admin",
    name: "Admin",
    description: "Manages users, roles, and permissions.",
    permissionKeys: ALL_PERMISSIONS,
    isSystem: true,
    userCount: 1,
    createdAt: "2026-12-07",
  },
  {
    id: "agent",
    name: "Agent",
    description: "Handles assigned tickets and requests.",
    permissionKeys: ["ticket.read", "ticket.update"],
    isSystem: true,
    userCount: 0,
    createdAt: "2026-12-07",
  },
  {
    id: "head",
    name: "Head of Division",
    description: "Oversees operations within a division.",
    permissionKeys: ["ticket.read", "ticket.assign_member"],
    isSystem: true,
    userCount: 0,
    createdAt: "2026-12-07",
  },
];

const Keys = Type.Object({ permissionKeys: Type.Array(Type.String()) });
function permissions(url: URL, init: RequestInit): Response {
  if (init.method !== "PUT")
    return json(
      Object.entries(PERMISSION_MODULES).map(([module, actions]) => ({ module, actions })),
    );
  const id = url.pathname.split("/").at(-2);
  const raw: unknown = JSON.parse(String(init.body));
  if (!Value.Check(Keys, raw)) return failure("Permission tidak valid.");
  roles = roles.map((r) => (r.id === id ? { ...r, permissionKeys: raw.permissionKeys } : r));
  return json(roles.find((r) => r.id === id));
}
function remove(id: string | undefined): Response {
  const role = roles.find((r) => r.id === id);
  if (role?.isSystem || role?.userCount)
    return failure("Role sedang digunakan atau merupakan role sistem.");
  roles = roles.filter((r) => r.id !== id);
  return new Response(null, { status: 204 });
}
function update(raw: unknown, id: string | undefined): Response {
  const existing = roles.find((r) => r.id === id);
  if (!existing) return failure("Role tidak ditemukan.");
  if (typeof raw !== "object" || raw === null) return failure("Role tidak valid.");
  const merged = { ...existing, ...raw };
  if (!Value.Check(RoleInput, merged)) return failure("Role tidak valid.");
  roles = roles.map((r) => (r.id === id ? merged : r));
  return json(merged);
}
function create(raw: unknown): Response {
  if (!Value.Check(RoleInput, raw)) return failure("Role tidak valid.");
  if (roles.some((r) => r.name === raw.name)) return failure("Role name already exists");
  const role: Role = {
    ...raw,
    id: crypto.randomUUID(),
    isSystem: false,
    userCount: 0,
    createdAt: new Date().toISOString(),
  };
  roles = [...roles, role];
  return json(role, 201);
}
const handler: DemoHandler = async (url, init) => {
  if (url.pathname.endsWith("/permissions")) return permissions(url, init);
  if (!url.pathname.includes("/roles")) return;
  const id = url.pathname.split("/").pop();
  const method = init.method ?? "GET";
  if (method === "GET") return json(roles);
  if (method === "DELETE") return remove(id);
  const raw: unknown = JSON.parse(String(init.body));
  return method === "PATCH" ? update(raw, id) : create(raw);
};
export default handler;
