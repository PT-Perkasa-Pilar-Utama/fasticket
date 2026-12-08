import { ALL_PERMISSIONS, type RoleName } from "@fasticket/shared";
import type { Actor } from "./session";

export interface DemoAccount extends Actor {
  email: string;
  role: { id: string; name: RoleName };
}
const basicPermissions = ["ticket.read", "ticket.create"];
export const demoAccounts: readonly [DemoAccount, ...DemoAccount[]] = [
  {
    id: "USR-001",
    username: "admin",
    name: "Admin PPU",
    email: "admin@ppu.test",
    role: { id: "admin", name: "Admin" },
    division: { id: "HR", name: "HR" },
    permissions: ALL_PERMISSIONS.filter((key) => key !== "ticket.create"),
  },
  {
    id: "USR-002",
    username: "xyz123",
    name: "User with Ticket",
    email: "xyz123@example.com",
    role: { id: "user", name: "User" },
    division: { id: "Infrastructure", name: "Infrastructure" },
    permissions: [...basicPermissions],
  },
  {
    id: "USR-003",
    username: "agent",
    name: "Agent PPU",
    email: "agent@ppu.test",
    role: { id: "agent", name: "Agent" },
    division: { id: "Infrastructure", name: "Infrastructure" },
    permissions: [...basicPermissions, "ticket.update"],
  },
  {
    id: "USR-004",
    username: "head",
    name: "Head of Division PPU",
    email: "head@ppu.test",
    role: { id: "head", name: "Head of Division" },
    division: { id: "Infrastructure", name: "Infrastructure" },
    permissions: [
      ...basicPermissions,
      "ticket.update",
      "ticket.assign_member",
      "ticket.set_priority",
      "workflow.read",
      "workflow.execute",
    ],
  },
];
const personaKey = "fasticket-demo-persona";
export function getDemoActor(): DemoAccount {
  return (
    demoAccounts.find((account) => account.role.name === sessionStorage.getItem(personaKey)) ??
    demoAccounts[0]
  );
}
export function selectDemoPersona(role: RoleName): void {
  sessionStorage.setItem(personaKey, role);
}
