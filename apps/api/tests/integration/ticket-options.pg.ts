import { afterAll, beforeAll, describe, expect, it } from "bun:test";
import type { TicketOptionItem } from "@fasticket/shared";
import { inArray } from "drizzle-orm";
import { ticketOptionsService } from "../../src/modules/tickets/options-service";
import { db } from "../../src/shared/db/client";
import { categories, divisions, projects } from "../../src/shared/db/schema";

interface EntityFixtures {
  tieLowId: string;
  tieHighId: string;
  laterId: string;
  archivedId: string;
  tieName: string;
  laterName: string;
  archivedName: string;
}

function makeIds(): { tieLowId: string; tieHighId: string; laterId: string; archivedId: string } {
  const [tieLowId, tieHighId] = [crypto.randomUUID(), crypto.randomUUID()].sort();
  if (!tieLowId || !tieHighId) throw new Error("Expected generated UUIDs");
  return {
    tieLowId,
    tieHighId,
    laterId: crypto.randomUUID(),
    archivedId: crypto.randomUUID(),
  };
}

const tag = `${Date.now().toString(36)}_${Math.random().toString(36).slice(2, 6)}`;

const catFx: EntityFixtures = {
  ...makeIds(),
  tieName: `00_PgOptCat_A_${tag}`,
  laterName: `00_PgOptCat_B_${tag}`,
  archivedName: `00_PgOptCat_Archived_${tag}`,
};

const divFx: EntityFixtures = {
  ...makeIds(),
  tieName: `00_PgOptDiv_A_${tag}`,
  laterName: `00_PgOptDiv_B_${tag}`,
  archivedName: `00_PgOptDiv_Archived_${tag}`,
};

const projFx: EntityFixtures = {
  ...makeIds(),
  tieName: `00_PgOptProj_A_${tag}`,
  laterName: `00_PgOptProj_B_${tag}`,
  archivedName: `00_PgOptProj_Archived_${tag}`,
};

beforeAll(async () => {
  const archivedAt = new Date();

  await db.insert(categories).values([
    { id: catFx.laterId, name: catFx.laterName },
    { id: catFx.tieHighId, name: catFx.tieName },
    { id: catFx.tieLowId, name: catFx.tieName },
    { id: catFx.archivedId, name: catFx.archivedName, deletedAt: archivedAt },
  ]);

  await db.insert(divisions).values([
    { id: divFx.laterId, name: divFx.laterName },
    { id: divFx.tieHighId, name: divFx.tieName },
    { id: divFx.tieLowId, name: divFx.tieName },
    { id: divFx.archivedId, name: divFx.archivedName, deletedAt: archivedAt },
  ]);

  await db.insert(projects).values([
    { id: projFx.laterId, name: projFx.laterName, startDate: "2026-01-01" },
    { id: projFx.tieHighId, name: projFx.tieName, startDate: "2026-01-01" },
    { id: projFx.tieLowId, name: projFx.tieName, startDate: "2026-01-01" },
    {
      id: projFx.archivedId,
      name: projFx.archivedName,
      startDate: "2026-01-01",
      deletedAt: archivedAt,
    },
  ]);
});

afterAll(async () => {
  await db
    .delete(categories)
    .where(
      inArray(categories.id, [catFx.tieLowId, catFx.tieHighId, catFx.laterId, catFx.archivedId]),
    );
  await db
    .delete(divisions)
    .where(
      inArray(divisions.id, [divFx.tieLowId, divFx.tieHighId, divFx.laterId, divFx.archivedId]),
    );
  await db
    .delete(projects)
    .where(
      inArray(projects.id, [projFx.tieLowId, projFx.tieHighId, projFx.laterId, projFx.archivedId]),
    );
});

function assertOrderedAndFiltered(rows: readonly TicketOptionItem[], fx: EntityFixtures): void {
  expect(rows.some((row) => row.id === fx.archivedId)).toBe(false);
  const matched = rows.filter(
    (row) => row.id === fx.tieLowId || row.id === fx.tieHighId || row.id === fx.laterId,
  );
  expect(matched).toEqual([
    { id: fx.tieLowId, name: fx.tieName },
    { id: fx.tieHighId, name: fx.tieName },
    { id: fx.laterId, name: fx.laterName },
  ]);
  const first = matched[0];
  expect(first).toBeDefined();
  if (!first) throw new Error("Expected matched option row");
  expect(Object.keys(first).sort()).toEqual(["id", "name"]);
}

describe("PostgreSQL integration: ticket reference options (issue #80)", () => {
  it("excludes archived rows, returns only id/name ordered by name ASC, id ASC, and paginates deterministically (AC-08.01, AC-08.04, AC-09.01, AC-10.01)", async () => {
    const [catPage, divPage, projPage] = await Promise.all([
      ticketOptionsService.listCategories({ page: 1, pageSize: 100 }),
      ticketOptionsService.listDivisions({ page: 1, pageSize: 100 }),
      ticketOptionsService.listProjects({ page: 1, pageSize: 100 }),
    ]);

    assertOrderedAndFiltered(catPage.data, catFx);
    assertOrderedAndFiltered(divPage.data, divFx);
    assertOrderedAndFiltered(projPage.data, projFx);

    const [slice1, slice2] = await Promise.all([
      ticketOptionsService.listCategories({ page: 1, pageSize: 2 }),
      ticketOptionsService.listCategories({ page: 2, pageSize: 2 }),
    ]);
    expect(slice1.data).toHaveLength(2);
    expect(slice1.meta.page).toBe(1);
    expect(slice1.meta.pageSize).toBe(2);
    expect(slice1.meta.total).toBeGreaterThanOrEqual(3);
    expect(slice1.meta.totalPages).toBe(Math.ceil(slice1.meta.total / 2));
    expect(slice2.meta.page).toBe(2);
    expect(slice2.data.length).toBeGreaterThanOrEqual(1);
    expect(slice1.data.map((row) => row.id)).not.toContain(slice2.data[0]?.id);
  });
});
