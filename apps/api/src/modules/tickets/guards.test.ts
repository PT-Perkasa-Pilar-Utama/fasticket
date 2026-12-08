import { describe, expect, it } from "bun:test";
import { ERROR_CODES } from "@fasticket/shared";
import type { SQL } from "drizzle-orm";
import { PgDialect } from "drizzle-orm/pg-core";
import type { Actor } from "../../shared/auth";
import type { DbExecutor } from "../../shared/db/client";
import { tickets } from "../../shared/db/schema";
import { DomainError } from "../../shared/errors";
import type { UsersRepository } from "../users/repository";
import { createUsersService } from "../users/service";
import { hasTicketsForUser } from "./service";

const ADMIN_ID = "11111111-1111-4111-8111-111111111111";
const CREATOR_ID = "22222222-2222-4222-8222-222222222221";
const ASSIGNEE_ID = "22222222-2222-4222-8222-222222222222";
const UNLINKED_ID = "22222222-2222-4222-8222-222222222223";

interface TicketLinkRow {
  id: string;
  createdById: string;
  assigneeId: string | null;
}

function createDialectCheckedExecutor(ticketRows: readonly TicketLinkRow[]) {
  const dialect = new PgDialect();
  const capturedQueries: Array<{ sql: string; params: unknown[] }> = [];

  const executor = {
    select() {
      return {
        from(table: unknown) {
          expect(table).toBe(tickets);
          return {
            where(condition: SQL) {
              const compiled = dialect.sqlToQuery(condition);
              capturedQueries.push(compiled);
              return {
                async limit(maxRows: number) {
                  const [creatorParam, assigneeParam] = compiled.params;
                  const matched = ticketRows.filter(
                    (row) => row.createdById === creatorParam || row.assigneeId === assigneeParam,
                  );
                  return matched.slice(0, maxRows).map((row) => ({ id: row.id }));
                },
              };
            },
          };
        },
      };
    },
  } as unknown as DbExecutor;

  return { executor, capturedQueries };
}

function createDeleteTestUsersService(executor: DbExecutor) {
  const deletedUserIds: string[] = [];
  const existingUsers = new Map([
    [
      CREATOR_ID,
      {
        id: CREATOR_ID,
        username: "creator.user",
        name: "Creator User",
        email: "creator@example.com",
        division: { id: "33333333-3333-4333-8333-333333333333", name: "HR" },
        role: { id: "44444444-4444-4444-8444-444444444444", name: "User" },
        isActive: true,
        createdAt: new Date().toISOString(),
        updatedAt: new Date().toISOString(),
      },
    ],
    [
      ASSIGNEE_ID,
      {
        id: ASSIGNEE_ID,
        username: "agent.user",
        name: "Agent User",
        email: "agent@example.com",
        division: { id: "33333333-3333-4333-8333-333333333333", name: "Infrastructure" },
        role: { id: "44444444-4444-4444-8444-444444444445", name: "Agent" },
        isActive: true,
        createdAt: new Date().toISOString(),
        updatedAt: new Date().toISOString(),
      },
    ],
    [
      UNLINKED_ID,
      {
        id: UNLINKED_ID,
        username: "unlinked.user",
        name: "Unlinked User",
        email: "unlinked@example.com",
        division: { id: "33333333-3333-4333-8333-333333333333", name: "HR" },
        role: { id: "44444444-4444-4444-8444-444444444444", name: "User" },
        isActive: true,
        createdAt: new Date().toISOString(),
        updatedAt: new Date().toISOString(),
      },
    ],
  ]);

  const repository = {
    async runInTransaction<T>(fn: (tx: DbExecutor) => Promise<T>) {
      return fn(executor);
    },
    async findUserById(id: string) {
      return existingUsers.get(id) ?? null;
    },
    async softDeleteUser(id: string) {
      deletedUserIds.push(id);
    },
  } as unknown as UsersRepository;

  const service = createUsersService({
    repository,
    findActiveDivisionById: async () => null,
    hasTicketsForUser: (userId) => hasTicketsForUser(userId, executor),
    revokeAllSessions: async () => {},
    recordAudit: async () => {},
    hashPassword: async (password) => password,
  });

  return { service, deletedUserIds };
}

const adminActor: Actor = {
  userId: ADMIN_ID,
  roleId: "00000000-0000-4000-8000-000000000001",
  roleName: "Admin",
  divisionId: "33333333-3333-4333-8333-333333333333",
  permissions: new Set(["user.delete"]),
};

const reqMeta = {
  requestId: "req-guard-test",
  ipAddress: "127.0.0.1",
  userAgent: "bun-test",
};

describe("Production ticket-link user deletion guard (AC-01.14)", () => {
  it("queries both created_by_id and assignee_id on tickets and blocks deleting linked users (AC-01.14)", async () => {
    const { executor, capturedQueries } = createDialectCheckedExecutor([
      {
        id: "77777777-7777-4777-8777-000000000001",
        createdById: CREATOR_ID,
        assigneeId: ASSIGNEE_ID,
      },
    ]);
    const { service, deletedUserIds } = createDeleteTestUsersService(executor);

    let creatorError: unknown;
    try {
      await service.deleteUser(adminActor, CREATOR_ID, reqMeta);
    } catch (error) {
      creatorError = error;
    }
    expect(creatorError).toBeInstanceOf(DomainError);
    expect((creatorError as DomainError).code).toBe(ERROR_CODES.USER_HAS_TICKETS);
    expect((creatorError as DomainError).status).toBe(409);

    let assigneeError: unknown;
    try {
      await service.deleteUser(adminActor, ASSIGNEE_ID, reqMeta);
    } catch (error) {
      assigneeError = error;
    }
    expect(assigneeError).toBeInstanceOf(DomainError);
    expect((assigneeError as DomainError).code).toBe(ERROR_CODES.USER_HAS_TICKETS);
    expect((assigneeError as DomainError).status).toBe(409);

    await service.deleteUser(adminActor, UNLINKED_ID, reqMeta);
    expect(deletedUserIds).toEqual([UNLINKED_ID]);

    expect(capturedQueries).toHaveLength(3);
    for (const query of capturedQueries) {
      expect(query.sql).toContain('"tickets"."created_by_id" = $1');
      expect(query.sql).toContain('"tickets"."assignee_id" = $2');
    }
  });
});
