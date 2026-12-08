import { afterAll, describe, expect, it } from "bun:test";
import { ERROR_CODES } from "@fasticket/shared";
import { eq, inArray } from "drizzle-orm";
import { drizzleProjectsRepository } from "../../src/modules/organization/projects-repository";
import { projectsService } from "../../src/modules/organization/projects-service";
import type { Actor } from "../../src/shared/auth";
import { db } from "../../src/shared/db/client";
import { auditLogs, projects, users } from "../../src/shared/db/schema";
import { DomainError } from "../../src/shared/errors";

const TEST_USER_AGENT = "pg-project-concurrency-integration";
const createdProjectIds: string[] = [];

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
    permissions: new Set(["project.create", "project.update"]),
  };
}

afterAll(async () => {
  if (createdProjectIds.length > 0) {
    await db.delete(projects).where(inArray(projects.id, createdProjectIds));
  }
  await db.delete(auditLogs).where(eq(auditLogs.userAgent, TEST_USER_AGENT));
});

describe("PostgreSQL integration: concurrent partial project date updates (AC-04.11)", () => {
  it("blocks endDate PATCH until startDate PATCH commits, then rejects invalid range (AC-04.11)", async () => {
    const actor = await loadAdminActor();
    const suffix = `${Date.now()}_a`;
    const meta = { requestId: `req-${suffix}`, ipAddress: "127.0.0.1", userAgent: TEST_USER_AGENT };

    const project = await projectsService.createProject(
      actor,
      { name: `PgDateRace_${suffix}`, startDate: "2026-01-01", endDate: "2026-12-31" },
      meta,
    );
    createdProjectIds.push(project.id);

    let signalLockHeld = () => {};
    const lockHeld = new Promise<void>((resolve) => {
      signalLockHeld = resolve;
    });
    let releaseStartTx = () => {};
    const startGate = new Promise<void>((resolve) => {
      releaseStartTx = resolve;
    });

    const startTxPromise = db.transaction(async (tx) => {
      const locked = await drizzleProjectsRepository.lockActiveProjectForUpdate(project.id, tx);
      expect(locked?.id).toBe(project.id);
      signalLockHeld();
      await startGate;
      await drizzleProjectsRepository.updateProject(
        project.id,
        { startDate: "2026-11-01", updatedAt: new Date() },
        tx,
      );
    });

    await lockHeld;

    let endSettled = false;
    const endUpdatePromise = projectsService
      .updateProject(actor, project.id, { endDate: "2026-02-01" }, meta)
      .finally(() => {
        endSettled = true;
      });

    await waitMs(150);
    expect(endSettled).toBe(false);

    releaseStartTx();
    await startTxPromise;

    let endError: unknown;
    try {
      await endUpdatePromise;
    } catch (error) {
      endError = error;
    }

    expect(endError).toBeInstanceOf(DomainError);
    expect((endError as DomainError).code).toBe(ERROR_CODES.VALIDATION_ERROR);
    expect((endError as DomainError).status).toBe(422);

    const persisted = await drizzleProjectsRepository.findProjectById(project.id);
    expect(persisted?.startDate).toBe("2026-11-01");
    expect(persisted?.endDate).toBe("2026-12-31");
  });

  it("blocks startDate PATCH until endDate PATCH commits, then rejects invalid range (AC-04.11)", async () => {
    const actor = await loadAdminActor();
    const suffix = `${Date.now()}_b`;
    const meta = { requestId: `req-${suffix}`, ipAddress: "127.0.0.1", userAgent: TEST_USER_AGENT };

    const project = await projectsService.createProject(
      actor,
      { name: `PgDateRace_${suffix}`, startDate: "2026-01-01", endDate: "2026-12-31" },
      meta,
    );
    createdProjectIds.push(project.id);

    let signalLockHeld = () => {};
    const lockHeld = new Promise<void>((resolve) => {
      signalLockHeld = resolve;
    });
    let releaseEndTx = () => {};
    const endGate = new Promise<void>((resolve) => {
      releaseEndTx = resolve;
    });

    const endTxPromise = db.transaction(async (tx) => {
      const locked = await drizzleProjectsRepository.lockActiveProjectForUpdate(project.id, tx);
      expect(locked?.id).toBe(project.id);
      signalLockHeld();
      await endGate;
      await drizzleProjectsRepository.updateProject(
        project.id,
        { endDate: "2026-02-01", updatedAt: new Date() },
        tx,
      );
    });

    await lockHeld;

    let startSettled = false;
    const startUpdatePromise = projectsService
      .updateProject(actor, project.id, { startDate: "2026-11-01" }, meta)
      .finally(() => {
        startSettled = true;
      });

    await waitMs(150);
    expect(startSettled).toBe(false);

    releaseEndTx();
    await endTxPromise;

    let startError: unknown;
    try {
      await startUpdatePromise;
    } catch (error) {
      startError = error;
    }

    expect(startError).toBeInstanceOf(DomainError);
    expect((startError as DomainError).code).toBe(ERROR_CODES.VALIDATION_ERROR);
    expect((startError as DomainError).status).toBe(422);

    const persisted = await drizzleProjectsRepository.findProjectById(project.id);
    expect(persisted?.startDate).toBe("2026-01-01");
    expect(persisted?.endDate).toBe("2026-02-01");
  });
});
