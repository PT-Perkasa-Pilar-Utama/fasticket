import { afterAll, describe, expect, it } from "bun:test";
import { ERROR_CODES } from "@fasticket/shared";
import { and, eq, inArray, isNotNull, isNull } from "drizzle-orm";
import {
  drizzleDivisionsRepository,
  selectActiveDivisionById,
} from "../../src/modules/organization/divisions-repository";
import { divisionsService } from "../../src/modules/organization/divisions-service";
import { drizzleUsersRepository } from "../../src/modules/users/repository";
import { usersService } from "../../src/modules/users/service";
import type { Actor } from "../../src/shared/auth";
import { db } from "../../src/shared/db/client";
import { auditLogs, divisions, roles, users } from "../../src/shared/db/schema";
import { DomainError } from "../../src/shared/errors";

const TEST_USER_AGENT = "pg-division-concurrency-integration";
const createdDivisionIds: string[] = [];
const createdUserIds: string[] = [];

function waitMs(ms: number): Promise<void> {
  return new Promise((resolve) => setTimeout(resolve, ms));
}

async function loadSeedContext(): Promise<{
  actor: Actor;
  baseDivisionId: string;
  baseRoleId: string;
}> {
  const [adminRow] = await db.select().from(users).where(eq(users.username, "admin")).limit(1);
  const [baseDiv] = await db.select().from(divisions).where(isNull(divisions.deletedAt)).limit(1);
  const [baseRole] = await db.select().from(roles).where(eq(roles.name, "User")).limit(1);
  if (!adminRow || !baseDiv || !baseRole) {
    throw new Error("Seed data required: run bun run db:migrate && bun run db:seed first.");
  }

  return {
    actor: {
      userId: adminRow.id,
      roleId: adminRow.roleId,
      roleName: "Admin",
      divisionId: adminRow.divisionId,
      permissions: new Set(["user.create", "user.update", "division.create", "division.delete"]),
    },
    baseDivisionId: baseDiv.id,
    baseRoleId: baseRole.id,
  };
}

async function countActiveUsersOnArchivedDivisions(): Promise<number> {
  const rows = await db
    .select({ userId: users.id })
    .from(users)
    .innerJoin(divisions, eq(users.divisionId, divisions.id))
    .where(and(isNull(users.deletedAt), isNotNull(divisions.deletedAt)));
  return rows.length;
}

afterAll(async () => {
  if (createdUserIds.length > 0) {
    await db.delete(users).where(inArray(users.id, createdUserIds));
  }
  if (createdDivisionIds.length > 0) {
    await db.delete(divisions).where(inArray(divisions.id, createdDivisionIds));
  }
  await db.delete(auditLogs).where(eq(auditLogs.userAgent, TEST_USER_AGENT));
});

describe("PostgreSQL integration: division delete vs user assignment concurrency (AC-03.10)", () => {
  it("blocks updateUser on FOR SHARE until FOR UPDATE delete commits, then rejects with VALIDATION_ERROR (AC-03.10)", async () => {
    const { actor, baseDivisionId, baseRoleId } = await loadSeedContext();
    const suffix = `${Date.now()}_a`;
    const meta = { requestId: `req-${suffix}`, ipAddress: "127.0.0.1", userAgent: TEST_USER_AGENT };

    const targetDiv = await divisionsService.createDivision(
      actor,
      { name: `PgRaceDiv_${suffix}` },
      meta,
    );
    createdDivisionIds.push(targetDiv.id);

    const tempUser = await usersService.createUser(
      actor,
      {
        username: `pgrace_${suffix}`,
        name: "PG Race User",
        email: `pgrace_${suffix}@example.com`,
        password: "Password123!",
        divisionId: baseDivisionId,
        roleId: baseRoleId,
      },
      meta,
    );
    createdUserIds.push(tempUser.id);

    let signalLockHeld = () => {};
    const lockHeld = new Promise<void>((resolve) => {
      signalLockHeld = resolve;
    });
    let releaseDeleteTx = () => {};
    const deleteGate = new Promise<void>((resolve) => {
      releaseDeleteTx = resolve;
    });

    const deleteTxPromise = db.transaction(async (tx) => {
      const locked = await drizzleDivisionsRepository.lockActiveDivisionForDelete(targetDiv.id, tx);
      expect(locked?.id).toBe(targetDiv.id);
      signalLockHeld();
      await deleteGate;
      await drizzleDivisionsRepository.softDeleteDivision(targetDiv.id, new Date(), tx);
    });

    await lockHeld;

    let updateSettled = false;
    const updatePromise = usersService
      .updateUser(actor, tempUser.id, { divisionId: targetDiv.id }, meta)
      .finally(() => {
        updateSettled = true;
      });

    await waitMs(150);
    expect(updateSettled).toBe(false);

    releaseDeleteTx();
    await deleteTxPromise;

    let updateError: unknown;
    try {
      await updatePromise;
    } catch (error) {
      updateError = error;
    }

    expect(updateError).toBeInstanceOf(DomainError);
    expect((updateError as DomainError).code).toBe(ERROR_CODES.VALIDATION_ERROR);
    expect((updateError as DomainError).status).toBe(422);

    const refreshed = await drizzleUsersRepository.findUserById(tempUser.id);
    expect(refreshed?.division.id).toBe(baseDivisionId);
    expect(await countActiveUsersOnArchivedDivisions()).toBe(0);
  });

  it("blocks deleteDivision on FOR UPDATE until FOR SHARE user insert commits, then rejects with DIVISION_IN_USE (AC-03.10)", async () => {
    const { actor, baseRoleId } = await loadSeedContext();
    const suffix = `${Date.now()}_b`;
    const meta = { requestId: `req-${suffix}`, ipAddress: "127.0.0.1", userAgent: TEST_USER_AGENT };

    const targetDiv = await divisionsService.createDivision(
      actor,
      { name: `PgRaceDiv_${suffix}` },
      meta,
    );
    createdDivisionIds.push(targetDiv.id);

    let signalShareHeld = () => {};
    const shareHeld = new Promise<void>((resolve) => {
      signalShareHeld = resolve;
    });
    let releaseAssignTx = () => {};
    const assignGate = new Promise<void>((resolve) => {
      releaseAssignTx = resolve;
    });

    const assignTxPromise = db.transaction(async (tx) => {
      const activeDiv = await selectActiveDivisionById(targetDiv.id, tx);
      expect(activeDiv?.id).toBe(targetDiv.id);
      signalShareHeld();
      await assignGate;
      const insertedId = await drizzleUsersRepository.insertUser(
        {
          username: `pgrace_${suffix}`,
          name: "PG Race Inserted User",
          email: `pgrace_${suffix}@example.com`,
          passwordHash: "not-a-login-user",
          divisionId: targetDiv.id,
          roleId: baseRoleId,
        },
        tx,
      );
      createdUserIds.push(insertedId);
    });

    await shareHeld;

    let deleteSettled = false;
    const deletePromise = divisionsService.deleteDivision(actor, targetDiv.id, meta).finally(() => {
      deleteSettled = true;
    });

    await waitMs(150);
    expect(deleteSettled).toBe(false);

    releaseAssignTx();
    await assignTxPromise;

    let deleteError: unknown;
    try {
      await deletePromise;
    } catch (error) {
      deleteError = error;
    }

    expect(deleteError).toBeInstanceOf(DomainError);
    expect((deleteError as DomainError).code).toBe(ERROR_CODES.DIVISION_IN_USE);
    expect((deleteError as DomainError).status).toBe(409);

    const activeDivAfter = await drizzleDivisionsRepository.findDivisionById(targetDiv.id);
    expect(activeDivAfter).not.toBeNull();
    expect(await countActiveUsersOnArchivedDivisions()).toBe(0);
  });
});
