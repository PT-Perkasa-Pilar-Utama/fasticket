import { describe, expect, test } from "vitest";
import type { Actor } from "../../lib/session";
import { canViewTicketDetail } from "./access";

function actorOf(role: string, permissions: string[] = ["ticket.read"]): Actor {
  return {
    id: "actor-1",
    username: "actor-1",
    name: role,
    role: { id: role, name: role },
    division: { id: "division-1", name: "Infrastructure" },
    permissions,
  } as unknown as Actor;
}

describe("canViewTicketDetail", () => {
  test("AC-09.04: Admin melihat tiket seluruh divisi tetapi tanpa aksi ke detail (US-11 tidak mencakup Admin)", () => {
    expect(canViewTicketDetail(actorOf("Admin"))).toBe(false);
  });

  test("AC-09.02, AC-09.03, AC-09.07: User, Agent, dan Head of Division mendapat aksi lihat detail", () => {
    for (const role of ["User", "Agent", "Head of Division"])
      expect(canViewTicketDetail(actorOf(role))).toBe(true);
  });

  test("AC-09.01: tanpa permission ticket.read atau tanpa sesi, aksi detail tidak tampil", () => {
    expect(canViewTicketDetail(actorOf("User", []))).toBe(false);
    expect(canViewTicketDetail(undefined)).toBe(false);
  });
});
