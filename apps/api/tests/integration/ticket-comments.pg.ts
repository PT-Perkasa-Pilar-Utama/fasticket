import { afterAll, beforeAll, describe, expect, it } from "bun:test";
import { ERROR_CODES } from "@fasticket/shared";
import { eq, inArray } from "drizzle-orm";
import { ticketCommentsService } from "../../src/modules/tickets/comments-service";
import type { Actor } from "../../src/shared/auth";
import { db } from "../../src/shared/db/client";
import {
  auditLogs,
  categories,
  divisions,
  roles,
  ticketComments,
  tickets,
  users,
} from "../../src/shared/db/schema";

const TEST_UA = "pg-ticket-comments-integration";
const createdTicketIds: string[] = [];
const createdCategoryIds: string[] = [];
const createdUserIds: string[] = [];
const createdRoleIds: string[] = [];
const createdDivisionIds: string[] = [];

let creatorActor: Actor;
let headInfraActor: Actor;
let outsiderActor: Actor;
let ticketId: string;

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
    permissions: new Set(["ticket.read", "ticket.update"]),
  };
}

beforeAll(async () => {
  const tag = `${Date.now().toString(36)}_${Math.random().toString(36).slice(2, 6)}`;
  const [divInfra] = await db
    .insert(divisions)
    .values({ name: `PgCmtInfra_${tag}` })
    .returning({ id: divisions.id });
  const [divHr] = await db
    .insert(divisions)
    .values({ name: `PgCmtHr_${tag}` })
    .returning({ id: divisions.id });
  const [roleRow] = await db
    .insert(roles)
    .values({ name: `PgCmtRole_${tag}`, isSystem: false })
    .returning({ id: roles.id });
  const [catRow] = await db
    .insert(categories)
    .values({ name: `PgCmtCat_${tag}` })
    .returning({ id: categories.id });
  if (!divInfra || !divHr || !roleRow || !catRow) throw new Error("Failed to seed comment refs");
  createdDivisionIds.push(divInfra.id, divHr.id);
  createdRoleIds.push(roleRow.id);
  createdCategoryIds.push(catRow.id);

  creatorActor = await insertUser(`pgcm_cr_${tag}`, divHr.id, roleRow.id, "User");
  headInfraActor = await insertUser(`pgcm_hd_${tag}`, divInfra.id, roleRow.id, "Head of Division");
  outsiderActor = await insertUser(`pgcm_os_${tag}`, divHr.id, roleRow.id, "User");

  const [row] = await db
    .insert(tickets)
    .values({
      ticketCode: `TKT-2092${String(Date.now()).slice(-4)}-0001`,
      title: `PG Comment Ticket ${tag}`,
      description: "Testing PostgreSQL comments",
      categoryId: catRow.id,
      destinationDivisionId: divInfra.id,
      createdById: creatorActor.userId,
      priority: "Medium",
      status: "In Progress",
    })
    .returning({ id: tickets.id });
  if (!row) throw new Error("Failed to insert test ticket");
  createdTicketIds.push(row.id);
  ticketId = row.id;
});

afterAll(async () => {
  if (createdTicketIds.length > 0) {
    await db.delete(ticketComments).where(inArray(ticketComments.ticketId, createdTicketIds));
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
  await db.delete(auditLogs).where(eq(auditLogs.userAgent, TEST_UA));
});

describe("PostgreSQL integration: append-only ticket comments (BE-S1-20)", () => {
  it("persists comments with FOR SHARE lock, audits ticket.comment_added, lists oldest-first, and blocks outsider (AC-20.01, AC-20.02)", async () => {
    const meta = { requestId: "pg-cmt-1", ipAddress: "127.0.0.1", userAgent: TEST_UA };
    const first = await ticketCommentsService.addComment(
      headInfraActor,
      ticketId,
      "Susi Susanto : susi@ppu.co.id",
      meta,
    );
    const second = await ticketCommentsService.addComment(
      creatorActor,
      ticketId,
      "Terima kasih, email sudah diterima",
      meta,
    );

    const listed = await ticketCommentsService.listComments(creatorActor, ticketId, {});
    expect(listed.meta.total).toBe(2);
    expect(listed.data.map((c) => c.id)).toEqual([first.id, second.id]);

    const audits = await db
      .select({ action: auditLogs.action })
      .from(auditLogs)
      .where(eq(auditLogs.entityId, ticketId));
    expect(audits.filter((a) => a.action === "ticket.comment_added")).toHaveLength(2);

    await expect(
      ticketCommentsService.addComment(outsiderActor, ticketId, "Nope", meta),
    ).rejects.toMatchObject({ code: ERROR_CODES.NOT_FOUND, status: 404 });
  });
});
