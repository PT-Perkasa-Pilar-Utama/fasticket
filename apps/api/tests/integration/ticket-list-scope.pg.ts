import { afterAll, beforeAll, describe, expect, it } from "bun:test";
import { inArray } from "drizzle-orm";
import { ticketListService } from "../../src/modules/tickets/list-service";
import type { Actor } from "../../src/shared/auth";
import { db } from "../../src/shared/db/client";
import { categories, divisions, roles, tickets, users } from "../../src/shared/db/schema";

const createdTicketIds: string[] = [];
const createdCategoryIds: string[] = [];
const createdUserIds: string[] = [];
const createdRoleIds: string[] = [];
const createdDivisionIds: string[] = [];

interface ScopeFixtures {
  prefix: string;
  adminActor: Actor;
  headInfraActor: Actor;
  agentInfraActor: Actor;
  userHrActor: Actor;
  userEmptyActor: Actor;
  ids: {
    hrToInfraAssigned: string;
    hrToInfraUnassigned: string;
    agentCreatedToMarketing: string;
    headCreatedToMarketing: string;
    marketingToMarketing: string;
    extra1: string;
    extra2: string;
    softDeleted: string;
  };
}

let fx: ScopeFixtures;

async function insertDivision(name: string): Promise<string> {
  const [row] = await db.insert(divisions).values({ name }).returning({ id: divisions.id });
  if (!row) throw new Error("Failed to insert test division");
  createdDivisionIds.push(row.id);
  return row.id;
}

async function insertRole(name: string): Promise<string> {
  const [row] = await db
    .insert(roles)
    .values({ name, isSystem: false })
    .returning({ id: roles.id });
  if (!row) throw new Error("Failed to insert test role");
  createdRoleIds.push(row.id);
  return row.id;
}

async function insertUser(
  username: string,
  divisionId: string,
  roleId: string,
  roleName: Actor["roleName"],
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
  createdUserIds.push(row.id);
  return {
    userId: row.id,
    roleId,
    roleName,
    divisionId,
    permissions: new Set(["ticket.read"]),
  };
}

async function insertTicketRow(params: {
  code: string;
  title: string;
  categoryId: string;
  destinationDivisionId: string;
  createdById: string;
  assigneeId?: string | null;
  deletedAt?: Date | null;
}): Promise<string> {
  const [row] = await db
    .insert(tickets)
    .values({
      ticketCode: params.code,
      title: params.title,
      description: `PG row-scope fixture ${params.code}`,
      categoryId: params.categoryId,
      projectId: null,
      destinationDivisionId: params.destinationDivisionId,
      createdById: params.createdById,
      assigneeId: params.assigneeId ?? null,
      priority: "Medium",
      status: params.assigneeId ? "In Progress" : "Open",
      deletedAt: params.deletedAt ?? null,
    })
    .returning({ id: tickets.id });
  if (!row) throw new Error("Failed to insert test ticket");
  createdTicketIds.push(row.id);
  return row.id;
}

beforeAll(async () => {
  const tag = `${Date.now().toString(36)}_${Math.random().toString(36).slice(2, 6)}`;
  const prefix = `PGSCOPE_${tag}`;
  const codeBase = `TKT-2099${String(Date.now()).slice(-4)}`;

  const divInfra = await insertDivision(`PgScopeInfra_${tag}`);
  const divHr = await insertDivision(`PgScopeHr_${tag}`);
  const divMarketing = await insertDivision(`PgScopeMkt_${tag}`);
  const roleId = await insertRole(`PgScopeRole_${tag}`);

  const [catRow] = await db
    .insert(categories)
    .values({ name: `PgScopeCat_${tag}` })
    .returning({ id: categories.id });
  if (!catRow) throw new Error("Failed to insert test category");
  createdCategoryIds.push(catRow.id);

  const adminActor = await insertUser(`pgsc_adm_${tag}`, divHr, roleId, "Admin");
  const headInfraActor = await insertUser(`pgsc_hod_${tag}`, divInfra, roleId, "Head of Division");
  const agentInfraActor = await insertUser(`pgsc_agt_${tag}`, divInfra, roleId, "Agent");
  const userHrActor = await insertUser(`pgsc_uhr_${tag}`, divHr, roleId, "User");
  const userMktActor = await insertUser(`pgsc_umk_${tag}`, divMarketing, roleId, "User");
  const userEmptyActor = await insertUser(`pgsc_emp_${tag}`, divMarketing, roleId, "User");

  const hrToInfraAssigned = await insertTicketRow({
    code: `${codeBase}-0001`,
    title: `${prefix} HR to Infra assigned`,
    categoryId: catRow.id,
    destinationDivisionId: divInfra,
    createdById: userHrActor.userId,
    assigneeId: agentInfraActor.userId,
  });
  const hrToInfraUnassigned = await insertTicketRow({
    code: `${codeBase}-0002`,
    title: `${prefix} HR to Infra unassigned`,
    categoryId: catRow.id,
    destinationDivisionId: divInfra,
    createdById: userHrActor.userId,
  });
  const agentCreatedToMarketing = await insertTicketRow({
    code: `${codeBase}-0003`,
    title: `${prefix} Agent created to Marketing`,
    categoryId: catRow.id,
    destinationDivisionId: divMarketing,
    createdById: agentInfraActor.userId,
  });
  const headCreatedToMarketing = await insertTicketRow({
    code: `${codeBase}-0004`,
    title: `${prefix} Head created to Marketing`,
    categoryId: catRow.id,
    destinationDivisionId: divMarketing,
    createdById: headInfraActor.userId,
  });
  const marketingToMarketing = await insertTicketRow({
    code: `${codeBase}-0005`,
    title: `${prefix} Marketing out of scope`,
    categoryId: catRow.id,
    destinationDivisionId: divMarketing,
    createdById: userMktActor.userId,
  });
  const extra1 = await insertTicketRow({
    code: `${codeBase}-0006`,
    title: `${prefix} Extra Marketing 1`,
    categoryId: catRow.id,
    destinationDivisionId: divMarketing,
    createdById: userMktActor.userId,
  });
  const extra2 = await insertTicketRow({
    code: `${codeBase}-0007`,
    title: `${prefix} Extra Marketing 2`,
    categoryId: catRow.id,
    destinationDivisionId: divMarketing,
    createdById: userMktActor.userId,
  });
  const softDeleted = await insertTicketRow({
    code: `${codeBase}-0008`,
    title: `${prefix} Soft deleted ticket`,
    categoryId: catRow.id,
    destinationDivisionId: divInfra,
    createdById: userHrActor.userId,
    assigneeId: agentInfraActor.userId,
    deletedAt: new Date(),
  });

  fx = {
    prefix,
    adminActor,
    headInfraActor,
    agentInfraActor,
    userHrActor,
    userEmptyActor,
    ids: {
      hrToInfraAssigned,
      hrToInfraUnassigned,
      agentCreatedToMarketing,
      headCreatedToMarketing,
      marketingToMarketing,
      extra1,
      extra2,
      softDeleted,
    },
  };
});

afterAll(async () => {
  if (createdTicketIds.length > 0) {
    await db.delete(tickets).where(inArray(tickets.id, createdTicketIds));
  }
  if (createdCategoryIds.length > 0) {
    await db.delete(categories).where(inArray(categories.id, createdCategoryIds));
  }
  if (createdUserIds.length > 0) {
    await db.delete(users).where(inArray(users.id, createdUserIds));
  }
  if (createdRoleIds.length > 0) {
    await db.delete(roles).where(inArray(roles.id, createdRoleIds));
  }
  if (createdDivisionIds.length > 0) {
    await db.delete(divisions).where(inArray(divisions.id, createdDivisionIds));
  }
});

describe("PostgreSQL integration: ticket list SQL row scope and pagination (BE-S1-09)", () => {
  it("scopes User to own active tickets and excludes out-of-scope and soft-deleted rows (AC-09.03)", async () => {
    const res = await ticketListService.listTickets(fx.userHrActor, { q: fx.prefix });
    const returnedIds = res.data.map((t) => t.id).sort();
    const expectedIds = [fx.ids.hrToInfraAssigned, fx.ids.hrToInfraUnassigned].sort();

    expect(returnedIds).toEqual(expectedIds);
    expect(returnedIds).not.toContain(fx.ids.marketingToMarketing);
    expect(returnedIds).not.toContain(fx.ids.softDeleted);
    expect(res.meta).toEqual({ page: 1, pageSize: 6, total: 2, totalPages: 1 });
  });

  it("scopes Agent to assigned or self-created active tickets and counts only in-scope rows (AC-09.01, AC-09.02)", async () => {
    const res = await ticketListService.listTickets(fx.agentInfraActor, { q: fx.prefix });
    const returnedIds = res.data.map((t) => t.id).sort();
    const expectedIds = [fx.ids.hrToInfraAssigned, fx.ids.agentCreatedToMarketing].sort();

    expect(returnedIds).toEqual(expectedIds);
    expect(returnedIds).not.toContain(fx.ids.hrToInfraUnassigned);
    expect(returnedIds).not.toContain(fx.ids.marketingToMarketing);
    expect(returnedIds).not.toContain(fx.ids.softDeleted);
    expect(res.meta).toEqual({ page: 1, pageSize: 6, total: 2, totalPages: 1 });
  });

  it("scopes Head of Division to destination division or self-created active tickets (AC-09.07)", async () => {
    const res = await ticketListService.listTickets(fx.headInfraActor, { q: fx.prefix });
    const returnedIds = res.data.map((t) => t.id).sort();
    const expectedIds = [
      fx.ids.hrToInfraAssigned,
      fx.ids.hrToInfraUnassigned,
      fx.ids.headCreatedToMarketing,
    ].sort();

    expect(returnedIds).toEqual(expectedIds);
    expect(returnedIds).not.toContain(fx.ids.marketingToMarketing);
    expect(returnedIds).not.toContain(fx.ids.softDeleted);
    expect(res.meta).toEqual({ page: 1, pageSize: 6, total: 3, totalPages: 1 });
  });

  it("allows Admin to view all active tickets across divisions with 6-row pagination and excludes soft-deleted rows (AC-09.04, AC-09.05)", async () => {
    const page1 = await ticketListService.listTickets(fx.adminActor, { q: fx.prefix, page: 1 });
    const page2 = await ticketListService.listTickets(fx.adminActor, { q: fx.prefix, page: 2 });

    expect(page1.data).toHaveLength(6);
    expect(page1.meta).toEqual({ page: 1, pageSize: 6, total: 7, totalPages: 2 });
    expect(page2.data).toHaveLength(1);
    expect(page2.meta).toEqual({ page: 2, pageSize: 6, total: 7, totalPages: 2 });

    const allReturnedIds = [...page1.data, ...page2.data].map((t) => t.id);
    expect(new Set(allReturnedIds).size).toBe(7);
    expect(allReturnedIds).not.toContain(fx.ids.softDeleted);
  });

  it("returns empty array and zero total when actor has no tickets in scope (AC-09.06)", async () => {
    const res = await ticketListService.listTickets(fx.userEmptyActor, { q: fx.prefix });
    expect(res.data).toEqual([]);
    expect(res.meta).toEqual({ page: 1, pageSize: 6, total: 0, totalPages: 0 });
  });
});
