import { afterAll, beforeAll, describe, expect, it } from "bun:test";
import { ticketListService } from "../../src/modules/tickets/list-service";
import type { Actor } from "../../src/shared/auth";
import { createTicketPgFixtureTracker } from "./ticket-pg-fixtures";

const tracker = createTicketPgFixtureTracker();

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

beforeAll(async () => {
  const tag = `${Date.now().toString(36)}_${Math.random().toString(36).slice(2, 6)}`;
  const prefix = `PGSCOPE_${tag}`;
  const codeBase = `TKT-2099${String(Date.now()).slice(-4)}`;

  const divInfra = await tracker.insertDivision(`PgScopeInfra_${tag}`);
  const divHr = await tracker.insertDivision(`PgScopeHr_${tag}`);
  const divMarketing = await tracker.insertDivision(`PgScopeMkt_${tag}`);
  const roleId = await tracker.insertRole(`PgScopeRole_${tag}`);
  const categoryId = await tracker.insertCategory(`PgScopeCat_${tag}`);

  const adminActor = await tracker.insertActor(`pgsc_adm_${tag}`, divHr, roleId, "Admin");
  const headInfraActor = await tracker.insertActor(
    `pgsc_hod_${tag}`,
    divInfra,
    roleId,
    "Head of Division",
  );
  const agentInfraActor = await tracker.insertActor(`pgsc_agt_${tag}`, divInfra, roleId, "Agent");
  const userHrActor = await tracker.insertActor(`pgsc_uhr_${tag}`, divHr, roleId, "User");
  const userMktActor = await tracker.insertActor(`pgsc_umk_${tag}`, divMarketing, roleId, "User");
  const userEmptyActor = await tracker.insertActor(`pgsc_emp_${tag}`, divMarketing, roleId, "User");

  const hrToInfraAssigned = await tracker.insertTicket({
    code: `${codeBase}-0001`,
    title: `${prefix} HR to Infra assigned`,
    categoryId,
    destinationDivisionId: divInfra,
    createdById: userHrActor.userId,
    assigneeId: agentInfraActor.userId,
  });
  const hrToInfraUnassigned = await tracker.insertTicket({
    code: `${codeBase}-0002`,
    title: `${prefix} HR to Infra unassigned`,
    categoryId,
    destinationDivisionId: divInfra,
    createdById: userHrActor.userId,
  });
  const agentCreatedToMarketing = await tracker.insertTicket({
    code: `${codeBase}-0003`,
    title: `${prefix} Agent created to Marketing`,
    categoryId,
    destinationDivisionId: divMarketing,
    createdById: agentInfraActor.userId,
  });
  const headCreatedToMarketing = await tracker.insertTicket({
    code: `${codeBase}-0004`,
    title: `${prefix} Head created to Marketing`,
    categoryId,
    destinationDivisionId: divMarketing,
    createdById: headInfraActor.userId,
  });
  const marketingToMarketing = await tracker.insertTicket({
    code: `${codeBase}-0005`,
    title: `${prefix} Marketing out of scope`,
    categoryId,
    destinationDivisionId: divMarketing,
    createdById: userMktActor.userId,
  });
  const extra1 = await tracker.insertTicket({
    code: `${codeBase}-0006`,
    title: `${prefix} Extra Marketing 1`,
    categoryId,
    destinationDivisionId: divMarketing,
    createdById: userMktActor.userId,
  });
  const extra2 = await tracker.insertTicket({
    code: `${codeBase}-0007`,
    title: `${prefix} Extra Marketing 2`,
    categoryId,
    destinationDivisionId: divMarketing,
    createdById: userMktActor.userId,
  });
  const softDeleted = await tracker.insertTicket({
    code: `${codeBase}-0008`,
    title: `${prefix} Soft deleted ticket`,
    categoryId,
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

afterAll(() => tracker.cleanup());

describe("PostgreSQL integration: ticket list SQL row scope and pagination (BE-S1-09)", () => {
  it("scopes User to own active tickets and excludes out-of-scope and soft-deleted rows (AC-09.03)", async () => {
    const res = await ticketListService.listTickets(fx.userHrActor, { q: fx.prefix });
    const returnedIds = res.data.map((t) => t.id).sort();
    expect(returnedIds).toEqual([fx.ids.hrToInfraAssigned, fx.ids.hrToInfraUnassigned].sort());
    expect(returnedIds).not.toContain(fx.ids.marketingToMarketing);
    expect(returnedIds).not.toContain(fx.ids.softDeleted);
    expect(res.meta).toEqual({ page: 1, pageSize: 6, total: 2, totalPages: 1 });
  });

  it("scopes Agent to assigned or self-created active tickets and counts only in-scope rows (AC-09.01, AC-09.02)", async () => {
    const res = await ticketListService.listTickets(fx.agentInfraActor, { q: fx.prefix });
    const returnedIds = res.data.map((t) => t.id).sort();
    expect(returnedIds).toEqual([fx.ids.hrToInfraAssigned, fx.ids.agentCreatedToMarketing].sort());
    expect(returnedIds).not.toContain(fx.ids.hrToInfraUnassigned);
    expect(returnedIds).not.toContain(fx.ids.marketingToMarketing);
    expect(returnedIds).not.toContain(fx.ids.softDeleted);
    expect(res.meta).toEqual({ page: 1, pageSize: 6, total: 2, totalPages: 1 });
  });

  it("scopes Head of Division to destination division or self-created active tickets (AC-09.07)", async () => {
    const res = await ticketListService.listTickets(fx.headInfraActor, { q: fx.prefix });
    const returnedIds = res.data.map((t) => t.id).sort();
    expect(returnedIds).toEqual(
      [fx.ids.hrToInfraAssigned, fx.ids.hrToInfraUnassigned, fx.ids.headCreatedToMarketing].sort(),
    );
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
