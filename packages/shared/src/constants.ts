export const ROLES = ["Admin", "User", "Agent", "Head of Division"] as const;
export type RoleName = (typeof ROLES)[number];

export const DEFAULT_ROLE: RoleName = "User";
export const TICKET_CREATOR_ROLES: readonly RoleName[] = ["User", "Agent", "Head of Division"];

export const TICKET_DETAIL_ROLES: readonly RoleName[] = ["User", "Agent", "Head of Division"];

export const TICKET_STATUSES = [
  "Open",
  "Acknowledged",
  "In Progress",
  "Pending",
  "Fixed",
  "Done",
] as const;
export type TicketStatus = (typeof TICKET_STATUSES)[number];

export const TICKET_PRIORITIES = ["Low", "Medium", "High", "Urgent"] as const;
export type TicketPriority = (typeof TICKET_PRIORITIES)[number];

export const DEFAULT_TICKET_PRIORITY: TicketPriority = "Medium";

export const TICKET_TRANSITIONS: Record<TicketStatus, readonly TicketStatus[]> = {
  Open: ["Acknowledged"],
  Acknowledged: ["In Progress"],
  "In Progress": ["Pending", "Fixed"],
  Pending: ["In Progress"],
  Fixed: ["Done", "In Progress"],
  Done: [],
};

export const TICKET_CODE_REGEX = /^TKT-\d{8}-\d{4}$/;
export const TICKET_CODE_PREFIX = "TKT";

export const ATTACHMENT_MAX_TOTAL_BYTES = 10 * 1024 * 1024;
export const ATTACHMENT_MIME_TYPES = ["image/jpeg", "image/png"] as const;

export const PERMISSION_MODULES = {
  ticket: ["create", "read", "update", "delete", "assign_member", "set_priority"],
  workflow: ["create", "read", "update", "delete", "execute"],
  division: ["create", "read", "update", "delete"],
  project: ["create", "read", "update", "delete"],
  category: ["create", "read", "update", "delete"],
  user: ["create", "read", "update", "delete", "assign_role"],
  role: ["create", "read", "update", "delete", "assign_permission"],
} as const;

export type PermissionModule = keyof typeof PERMISSION_MODULES;
export type PermissionKey = string;

export const ALL_PERMISSIONS: PermissionKey[] = Object.entries(PERMISSION_MODULES).flatMap(
  ([module, actions]) => actions.map((action) => `${module}.${action}`),
);

export function isTicketStatus(value: string): value is TicketStatus {
  return (TICKET_STATUSES as readonly string[]).includes(value);
}

export function canTransition(from: TicketStatus, to: TicketStatus): boolean {
  return TICKET_TRANSITIONS[from].includes(to);
}
