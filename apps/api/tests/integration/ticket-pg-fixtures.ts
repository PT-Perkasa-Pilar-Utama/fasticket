import type { TicketPriority, TicketStatus } from "@fasticket/shared";
import { eq, inArray } from "drizzle-orm";
import type { Actor } from "../../src/shared/auth";
import { db } from "../../src/shared/db/client";
import {
  auditLogs,
  categories,
  divisions,
  roles,
  tickets,
  users,
} from "../../src/shared/db/schema";

export interface TicketFixtureInput {
  code: string;
  title: string;
  description?: string;
  categoryId: string;
  destinationDivisionId: string;
  createdById: string;
  assigneeId?: string | null;
  priority?: TicketPriority;
  status?: TicketStatus;
  deletedAt?: Date | null;
}

export function createTicketPgFixtureTracker() {
  const ticketIds: string[] = [];
  const categoryIds: string[] = [];
  const userIds: string[] = [];
  const roleIds: string[] = [];
  const divisionIds: string[] = [];

  return {
    async insertDivision(name: string): Promise<string> {
      const [row] = await db.insert(divisions).values({ name }).returning({ id: divisions.id });
      if (!row) throw new Error("Failed to insert test division");
      divisionIds.push(row.id);
      return row.id;
    },

    async insertCategory(name: string): Promise<string> {
      const [row] = await db.insert(categories).values({ name }).returning({ id: categories.id });
      if (!row) throw new Error("Failed to insert test category");
      categoryIds.push(row.id);
      return row.id;
    },

    async insertRole(name: string): Promise<string> {
      const [row] = await db
        .insert(roles)
        .values({ name, isSystem: false })
        .returning({ id: roles.id });
      if (!row) throw new Error("Failed to insert test role");
      roleIds.push(row.id);
      return row.id;
    },

    async insertActor(
      username: string,
      divisionId: string,
      roleId: string,
      roleName: Actor["roleName"],
      permissions: readonly string[] = ["ticket.read"],
    ): Promise<Actor> {
      const [row] = await db
        .insert(users)
        .values({
          username,
          email: `${username}@fasticket.local`,
          name: username,
          passwordHash: "not-used-in-test",
          divisionId,
          roleId,
          isActive: true,
        })
        .returning({ id: users.id });
      if (!row) throw new Error("Failed to insert test user");
      userIds.push(row.id);
      return {
        userId: row.id,
        roleId,
        roleName,
        divisionId,
        permissions: new Set(permissions),
      };
    },

    async insertTicket(params: TicketFixtureInput): Promise<string> {
      const [row] = await db
        .insert(tickets)
        .values({
          ticketCode: params.code,
          title: params.title,
          description: params.description ?? `PG fixture ${params.code}`,
          categoryId: params.categoryId,
          projectId: null,
          destinationDivisionId: params.destinationDivisionId,
          createdById: params.createdById,
          assigneeId: params.assigneeId ?? null,
          priority: params.priority ?? "Medium",
          status: params.status ?? (params.assigneeId ? "In Progress" : "Open"),
          deletedAt: params.deletedAt ?? null,
        })
        .returning({ id: tickets.id });
      if (!row) throw new Error("Failed to insert test ticket");
      ticketIds.push(row.id);
      return row.id;
    },

    async cleanup(auditUserAgent?: string): Promise<void> {
      const steps: Array<[readonly string[], () => Promise<unknown>]> = [
        [ticketIds, () => db.delete(tickets).where(inArray(tickets.id, ticketIds))],
        [categoryIds, () => db.delete(categories).where(inArray(categories.id, categoryIds))],
        [userIds, () => db.delete(users).where(inArray(users.id, userIds))],
        [roleIds, () => db.delete(roles).where(inArray(roles.id, roleIds))],
        [divisionIds, () => db.delete(divisions).where(inArray(divisions.id, divisionIds))],
      ];
      for (const [ids, runDelete] of steps) {
        if (ids.length > 0) await runDelete();
      }
      if (auditUserAgent) {
        await db.delete(auditLogs).where(eq(auditLogs.userAgent, auditUserAgent));
      }
    },
  };
}
