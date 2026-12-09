import { afterAll, describe, expect, it } from "bun:test";
import { DEFAULT_ROLE, ERROR_CODES } from "@fasticket/shared";
import { and, eq, inArray, isNotNull, isNull } from "drizzle-orm";
import { drizzleDivisionsRepository } from "../../src/modules/organization/divisions-repository";
import { divisionsService } from "../../src/modules/organization/divisions-service";
import {
  findActiveDivisionById,
  listActiveDivisionOptions,
} from "../../src/modules/organization/service";
import { registerUserWithDefaultRole } from "../../src/modules/users/registration";
import { drizzleUsersRepository } from "../../src/modules/users/repository";
import type { Actor } from "../../src/shared/auth";
import { db } from "../../src/shared/db/client";
import { auditLogs, divisions, users } from "../../src/shared/db/schema";
import { DomainError } from "../../src/shared/errors";

const TEST_USER_AGENT = "pg-registration-concurrency-integration";
const createdDivisionIds: string[] = [];
const createdUserIds: string[] = [];

function waitMs(ms: number): Promise<void> {
  return new Promise((resolve) => setTimeout(resolve, ms));
}

async function loadAdminActor(): Promise<Actor> {
  const [adminRow] = await db.select().from(users).where(eq(users.username, "admin")).limit(1);
  if (!adminRow) {
    throw new Error("Seed data required: run bun run db:migrate && bun run db:seed first.");
  }
  return {
    userId: adminRow.id,
    roleId: adminRow.roleId,
    roleName: "Admin",
    divisionId: adminRow.divisionId,
    permissions: new Set(["division.create", "division.delete"]),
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

describe("PostgreSQL integration: registration vs division delete concurrency (AC-06.02, AC-06.04)", () => {
  it("blocks registration on FOR SHARE until FOR UPDATE division delete commits, then rejects archived division (AC-06.04)", async () => {
    const actor = await loadAdminActor();
    const suffix = `${Date.now()}_a`;
    const meta = { requestId: `req-${suffix}`, ipAddress: "127.0.0.1", userAgent: TEST_USER_AGENT };

    const targetDiv = await divisionsService.createDivision(
      actor,
      { name: `PgRegDiv_${suffix}` },
      meta,
    );
    createdDivisionIds.push(targetDiv.id);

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

    let registerSettled = false;
    const registerPromise = registerUserWithDefaultRole(
      {
        name: "Budi Concurrent",
        username: `reg_race_${suffix}`,
        email: `reg_race_${suffix}@example.com`,
        password: "Password123!",
        divisionId: targetDiv.id,
      },
      meta,
    ).finally(() => {
      registerSettled = true;
    });

    await waitMs(250);
    expect(registerSettled).toBe(false);

    releaseDeleteTx();
    await deleteTxPromise;

    let registerError: unknown;
    try {
      const created = await registerPromise;
      createdUserIds.push(created.id);
    } catch (error) {
      registerError = error;
    }

    expect(registerError).toBeInstanceOf(DomainError);
    expect((registerError as DomainError).code).toBe(ERROR_CODES.VALIDATION_ERROR);
    expect((registerError as DomainError).status).toBe(422);
    expect(await countActiveUsersOnArchivedDivisions()).toBe(0);
  });

  it("blocks deleteDivision on FOR UPDATE until FOR SHARE registration insert commits, then rejects with DIVISION_IN_USE (AC-06.02)", async () => {
    const actor = await loadAdminActor();
    const suffix = `${Date.now()}_b`;
    const meta = { requestId: `req-${suffix}`, ipAddress: "127.0.0.1", userAgent: TEST_USER_AGENT };

    const targetDiv = await divisionsService.createDivision(
      actor,
      { name: `PgRegDiv_${suffix}` },
      meta,
    );
    createdDivisionIds.push(targetDiv.id);

    let signalShareHeld = () => {};
    const shareHeld = new Promise<void>((resolve) => {
      signalShareHeld = resolve;
    });
    let releaseRegisterTx = () => {};
    const registerGate = new Promise<void>((resolve) => {
      releaseRegisterTx = resolve;
    });

    const registerTxPromise = db.transaction(async (tx) => {
      const activeDiv = await findActiveDivisionById(targetDiv.id, tx);
      const defaultRole = await drizzleUsersRepository.findActiveRoleByName(DEFAULT_ROLE, tx);
      expect(activeDiv?.id).toBe(targetDiv.id);
      expect(defaultRole).not.toBeNull();
      signalShareHeld();
      await registerGate;
      const insertedId = await drizzleUsersRepository.insertUser(
        {
          username: `reg_race_${suffix}`,
          name: "Budi Registered",
          email: `reg_race_${suffix}@example.com`,
          passwordHash: "not-a-login-user",
          divisionId: targetDiv.id,
          roleId: defaultRole?.id ?? "",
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

    releaseRegisterTx();
    await registerTxPromise;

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

  it("returns only active divisions ordered by name from listActiveDivisionOptions (AC-06.01)", async () => {
    const actor = await loadAdminActor();
    const suffix = `${Date.now()}_opt`;
    const meta = { requestId: `req-${suffix}`, ipAddress: "127.0.0.1", userAgent: TEST_USER_AGENT };

    const activeDiv = await divisionsService.createDivision(
      actor,
      { name: `AAA_PgPublicDiv_${suffix}` },
      meta,
    );
    const archivedDiv = await divisionsService.createDivision(
      actor,
      { name: `AAB_PgArchivedDiv_${suffix}` },
      meta,
    );
    createdDivisionIds.push(activeDiv.id, archivedDiv.id);

    await divisionsService.deleteDivision(actor, archivedDiv.id, meta);

    const options = await listActiveDivisionOptions();
    const ids = options.map((d) => d.id);
    expect(ids).toContain(activeDiv.id);
    expect(ids).not.toContain(archivedDiv.id);
    const matched = options.find((d) => d.id === activeDiv.id);
    expect(matched).toEqual({ id: activeDiv.id, name: activeDiv.name });
    expect(Object.keys(matched ?? {}).sort()).toEqual(["id", "name"]);
  });
});
