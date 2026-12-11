import { afterAll, beforeAll, describe, expect, it } from "bun:test";
import { ticketListService } from "../../src/modules/tickets/list-service";
import type { Actor } from "../../src/shared/auth";
import { createTicketPgFixtureTracker } from "./ticket-pg-fixtures";

const tracker = createTicketPgFixtureTracker();

interface FilterFixtures {
  prefix: string;
  adminActor: Actor;
  headInfraActor: Actor;
  divInfra: string;
  divMarketing: string;
  catEmail: string;
  catNetwork: string;
  codeUrgent: string;
  ids: {
    lowOpen: string;
    mediumInProgress: string;
    highFixed: string;
    urgentDone: string;
  };
}

let fx: FilterFixtures;

beforeAll(async () => {
  const tag = `${Date.now().toString(36)}_${Math.random().toString(36).slice(2, 6)}`;
  const prefix = `PGFLT_${tag}`;
  const codeBase = `TKT-2098${String(Date.now()).slice(-4)}`;

  const divInfra = await tracker.insertDivision(`PgFltInfra_${tag}`);
  const divMarketing = await tracker.insertDivision(`PgFltMkt_${tag}`);
  const catEmail = await tracker.insertCategory(`PgFltEmail_${tag}`);
  const catNetwork = await tracker.insertCategory(`PgFltNet_${tag}`);
  const roleId = await tracker.insertRole(`PgFltRole_${tag}`);

  const adminActor = await tracker.insertActor(`pgflt_adm_${tag}`, divInfra, roleId, "Admin");
  const headInfraActor = await tracker.insertActor(
    `pgflt_hod_${tag}`,
    divInfra,
    roleId,
    "Head of Division",
  );
  const userOther = await tracker.insertActor(`pgflt_usr_${tag}`, divMarketing, roleId, "User");

  const lowOpen = await tracker.insertTicket({
    code: `${codeBase}-0001`,
    title: `${prefix} VPN Alpha`,
    description: "Cannot reach intranet gateway",
    categoryId: catNetwork,
    destinationDivisionId: divInfra,
    createdById: userOther.userId,
    priority: "Low",
    status: "Open",
  });
  const mediumInProgress = await tracker.insertTicket({
    code: `${codeBase}-0002`,
    title: `${prefix} Mailbox Provisioning`,
    description: "Onboarding mailbox for HR staff",
    categoryId: catEmail,
    destinationDivisionId: divInfra,
    createdById: userOther.userId,
    priority: "Medium",
    status: "In Progress",
  });
  const highFixed = await tracker.insertTicket({
    code: `${codeBase}-0003`,
    title: `${prefix} Campaign Asset`,
    description: "Need banner upload fix keyword_unique_desc",
    categoryId: catEmail,
    destinationDivisionId: divMarketing,
    createdById: userOther.userId,
    priority: "High",
    status: "Fixed",
  });
  const codeUrgent = `${codeBase}-0004`;
  const urgentDone = await tracker.insertTicket({
    code: codeUrgent,
    title: `${prefix} Core Switch Outage`,
    description: "Critical datacenter packet loss",
    categoryId: catNetwork,
    destinationDivisionId: divMarketing,
    createdById: userOther.userId,
    priority: "Urgent",
    status: "Done",
  });

  fx = {
    prefix,
    adminActor,
    headInfraActor,
    divInfra,
    divMarketing,
    catEmail,
    catNetwork,
    codeUrgent,
    ids: { lowOpen, mediumInProgress, highFixed, urgentDone },
  };
});

afterAll(() => tracker.cleanup());

describe("PostgreSQL integration: ticket SQL filtering and rank sorting (BE-S1-10)", () => {
  it("filters by q across title, description, and ticket code in PostgreSQL (AC-10.01, AC-10.04)", async () => {
    const byTitle = await ticketListService.listTickets(fx.adminActor, {
      q: `${fx.prefix} mailbox`,
    });
    expect(byTitle.data.map((t) => t.id)).toEqual([fx.ids.mediumInProgress]);
    expect(byTitle.meta.total).toBe(1);

    const byDesc = await ticketListService.listTickets(fx.adminActor, {
      q: "keyword_unique_desc",
    });
    expect(byDesc.data.map((t) => t.id)).toEqual([fx.ids.highFixed]);
    expect(byDesc.meta.total).toBe(1);

    const byCode = await ticketListService.listTickets(fx.adminActor, {
      q: fx.codeUrgent.toLowerCase(),
    });
    expect(byCode.data.map((t) => t.id)).toEqual([fx.ids.urgentDone]);
    expect(byCode.meta.total).toBe(1);
  });

  it("applies conjunctive status, categoryId, divisionId, and priority SQL filters with matching meta.total and scope narrowing (AC-10.02, AC-10.03, AC-10.04)", async () => {
    const combined = await ticketListService.listTickets(fx.adminActor, {
      q: fx.prefix,
      status: "In Progress",
      categoryId: fx.catEmail,
      divisionId: fx.divInfra,
      priority: "Medium",
    });
    expect(combined.data.map((t) => t.id)).toEqual([fx.ids.mediumInProgress]);
    expect(combined.meta.total).toBe(1);

    const outOfScopeDivision = await ticketListService.listTickets(fx.headInfraActor, {
      q: fx.prefix,
      divisionId: fx.divMarketing,
    });
    expect(outOfScopeDivision.data).toEqual([]);
    expect(outOfScopeDivision.meta.total).toBe(0);
  });

  it("sorts tickets by priority rank CASE expression in both asc and desc directions (AC-10.05)", async () => {
    const ascRes = await ticketListService.listTickets(fx.adminActor, {
      q: fx.prefix,
      sort: "priority",
      order: "asc",
    });
    expect(ascRes.meta.total).toBe(4);
    expect(ascRes.data.map((t) => t.priority)).toEqual(["Low", "Medium", "High", "Urgent"]);

    const descRes = await ticketListService.listTickets(fx.adminActor, {
      q: fx.prefix,
      sort: "priority",
      order: "desc",
    });
    expect(descRes.meta.total).toBe(4);
    expect(descRes.data.map((t) => t.priority)).toEqual(["Urgent", "High", "Medium", "Low"]);
  });

  it("sorts tickets by status lifecycle rank CASE expression in both asc and desc directions (AC-10.05)", async () => {
    const ascRes = await ticketListService.listTickets(fx.adminActor, {
      q: fx.prefix,
      sort: "status",
      order: "asc",
    });
    expect(ascRes.meta.total).toBe(4);
    expect(ascRes.data.map((t) => t.status)).toEqual(["Open", "In Progress", "Fixed", "Done"]);

    const descRes = await ticketListService.listTickets(fx.adminActor, {
      q: fx.prefix,
      sort: "status",
      order: "desc",
    });
    expect(descRes.meta.total).toBe(4);
    expect(descRes.data.map((t) => t.status)).toEqual(["Done", "Fixed", "In Progress", "Open"]);
  });
});
