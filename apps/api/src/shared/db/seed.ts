import { ALL_PERMISSIONS, type PermissionKey, ROLES, type RoleName } from "@fasticket/shared";
import { eq } from "drizzle-orm";
import { db, queryClient } from "./client";
import {
  categories,
  divisions,
  permissions,
  projects,
  rolePermissions,
  roles,
  users,
} from "./schema";

const DIVISIONS = [
  "HR",
  "Infrastructure",
  "Engineer",
  "Marketing",
  "Business Analyst",
  "Project Management",
];

const PROJECTS = [
  { name: "JFAST", startDate: "2026-02-04", endDate: "2026-07-04" },
  { name: "Catalog App", startDate: "2026-02-04", endDate: null },
];

const CATEGORIES = ["New Email Creation", "Project Issue", "Server Issue", "Access Request"];

/**
 * Development seed matrix. It is not a production policy: an Admin edits the
 * matrix through the Roles screen, as required by AC-02.03.
 */
const ROLE_SEED: Record<RoleName, PermissionKey[]> = {
  Admin: ALL_PERMISSIONS,
  "Head of Division": [
    "ticket.create",
    "ticket.read",
    "ticket.update",
    "ticket.assign_member",
    "ticket.set_priority",
    "workflow.read",
    "division.read",
    "project.read",
    "category.read",
    "user.read",
    "role.read",
  ],
  Agent: [
    "ticket.create",
    "ticket.read",
    "ticket.update",
    "division.read",
    "project.read",
    "category.read",
  ],
  User: [
    "ticket.create",
    "ticket.read",
    "ticket.update",
    "division.read",
    "project.read",
    "category.read",
  ],
};

async function main(): Promise<void> {
  for (const key of ALL_PERMISSIONS) {
    const parts = key.split(".");
    const module = parts[0] ?? "";
    const action = parts[1] ?? "";
    await db.insert(permissions).values({ key, module, action }).onConflictDoNothing();
  }

  const permissionRows = await db.select().from(permissions);
  const permissionIdByKey = new Map(permissionRows.map((row) => [row.key, row.id]));

  const roleIdByName = new Map<string, string>();
  for (const roleName of ROLES) {
    const existing = await db.select().from(roles).where(eq(roles.name, roleName)).limit(1);
    const role =
      existing[0] ??
      (
        await db
          .insert(roles)
          .values({
            name: roleName,
            description: `${roleName} (seeded)`,
            isSystem: true,
          })
          .returning()
      )[0];
    if (!role) throw new Error(`Failed to seed role ${roleName}`);
    roleIdByName.set(roleName, role.id);
  }

  for (const roleName of ROLES) {
    const roleId = roleIdByName.get(roleName);
    if (!roleId) throw new Error(`Missing role ${roleName}`);
    for (const permissionKey of ROLE_SEED[roleName]) {
      const permissionId = permissionIdByKey.get(permissionKey);
      if (!permissionId) throw new Error(`Missing permission ${permissionKey}`);
      await db.insert(rolePermissions).values({ roleId, permissionId }).onConflictDoNothing();
    }
  }

  const divisionIdByName = new Map<string, string>();
  for (const name of DIVISIONS) {
    const existing = await db.select().from(divisions).where(eq(divisions.name, name)).limit(1);
    const division = existing[0] ?? (await db.insert(divisions).values({ name }).returning())[0];
    if (!division) throw new Error(`Failed to seed division ${name}`);
    divisionIdByName.set(name, division.id);
  }

  for (const project of PROJECTS) {
    const existing = await db
      .select()
      .from(projects)
      .where(eq(projects.name, project.name))
      .limit(1);
    if (!existing[0]) {
      await db.insert(projects).values(project);
    }
  }

  for (const name of CATEGORIES) {
    const existing = await db.select().from(categories).where(eq(categories.name, name)).limit(1);
    if (!existing[0]) {
      await db.insert(categories).values({ name });
    }
  }

  const adminRoleId = roleIdByName.get("Admin");
  const hrDivisionId = divisionIdByName.get("HR");
  if (!adminRoleId || !hrDivisionId) {
    throw new Error("Seed prerequisites missing");
  }

  const adminUsername = Bun.env.SEED_ADMIN_USERNAME ?? "admin";
  const existingAdmin = await db
    .select()
    .from(users)
    .where(eq(users.username, adminUsername))
    .limit(1);
  if (!existingAdmin[0]) {
    const seedPassword = Bun.env.SEED_ADMIN_PASSWORD;
    if (!seedPassword && Bun.env.APP_ENV === "production") {
      throw new Error("SEED_ADMIN_PASSWORD is required when seeding production");
    }
    await db.insert(users).values({
      username: adminUsername,
      email: Bun.env.SEED_ADMIN_EMAIL ?? "admin@fasticket.local",
      name: "System Administrator",
      passwordHash: await Bun.password.hash(seedPassword ?? "Admin123!", { algorithm: "argon2id" }),
      divisionId: hrDivisionId,
      roleId: adminRoleId,
    });
  }

  console.log("Seed complete");
  await queryClient.end();
}

main().catch(async (error: unknown) => {
  console.error(error);
  await queryClient.end();
  process.exit(1);
});
