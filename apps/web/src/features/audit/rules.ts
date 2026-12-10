import { ROLES } from "@fasticket/shared";
import type { Actor } from "../../lib/session";
import type { AuditRow } from "./api";

const [ADMIN] = ROLES;

export const AUDIT_PAGE_SIZE = 7;

export type AuditSortBy = "" | "date" | "activity" | "username";
export type AuditOrder = "desc" | "asc";

export interface AuditFilters {
  q: string;
  date: string;
  sortBy: AuditSortBy;
  order: AuditOrder;
}

export const EMPTY_FILTERS: AuditFilters = {
  q: "",
  date: "",
  sortBy: "",
  order: "desc",
};

const ACTION_LABELS: Record<string, string> = {
  "auth.login_succeeded": "Login",
  "auth.login_failed": "Login Failed",
  "auth.logged_out": "Logout",
  "ticket.created": "Create Ticket",
  "ticket.updated": "Update Ticket",
  "ticket.deleted": "Delete Ticket",
  "ticket.assigned": "Assign Ticket",
  "ticket.status_changed": "Update Ticket Status",
  "ticket.priority_changed": "Update Ticket Priority",
  "user.created": "Create User",
  "user.updated": "Update User",
  "user.deleted": "Delete User",
  "role.created": "Create Role",
  "role.updated": "Update Role",
  "role.deleted": "Delete Role",
  "role.permissions_changed": "Update Role Permissions",
  "division.created": "Create Division",
  "division.updated": "Update Division",
  "division.deleted": "Delete Division",
  "project.created": "Create Project",
  "project.updated": "Update Project",
  "project.deleted": "Delete Project",
  "category.created": "Create Category",
  "category.updated": "Update Category",
  "category.deleted": "Delete Category",
  "workflow.created": "Create Workflow",
  "workflow.updated": "Update Workflow",
  "workflow.deleted": "Delete Workflow",
};

// The API checks the Admin role directly because the permission matrix has no audit key (Q-28).
export function canViewAudit(actor: Actor | undefined): boolean {
  return actor?.role.name === ADMIN;
}

export function activityLabel(action: string): string {
  const mapped = ACTION_LABELS[action];
  if (mapped) return mapped;
  return action
    .split(/[._]/g)
    .filter(Boolean)
    .map((part) => part.charAt(0).toUpperCase() + part.slice(1))
    .join(" ");
}

export function usernameLabel(actor: { username?: string; name?: string } | null): string {
  return actor?.username || actor?.name || "-";
}

export function resolveActorId(
  keyword: string,
  actors: readonly { id: string; name: string; username?: string }[] | undefined,
): string | undefined {
  const needle = keyword.trim().toLowerCase();
  if (!needle || !actors?.length) return undefined;
  const exact = actors.find(
    (item) => item.username?.toLowerCase() === needle || item.name.toLowerCase() === needle,
  );
  return exact?.id;
}

export function auditQuery(page: number, filters: AuditFilters, actorId?: string) {
  return {
    page,
    pageSize: AUDIT_PAGE_SIZE,
    from: filters.date || undefined,
    to: filters.date || undefined,
    actorId: actorId || undefined,
    order: filters.order,
  };
}

// Render timestamps in Asia/Jakarta (GMT +7) matching Figma Date Activity & Time Activity columns.
const jakartaParts = new Intl.DateTimeFormat("en-GB", {
  year: "numeric",
  month: "2-digit",
  day: "2-digit",
  hour: "2-digit",
  minute: "2-digit",
  second: "2-digit",
  hourCycle: "h23",
  timeZone: "Asia/Jakarta",
});

function parseJakartaParts(value: string) {
  const date = new Date(value);
  if (Number.isNaN(date.getTime())) return null;
  const parts = jakartaParts.formatToParts(date);
  const part = (type: Intl.DateTimeFormatPartTypes) =>
    parts.find((item) => item.type === type)?.value ?? "";
  return {
    day: part("day"),
    month: part("month"),
    year: part("year"),
    hour: part("hour"),
    minute: part("minute"),
    second: part("second"),
  };
}

export function formatDateActivity(value: string): string {
  const parts = parseJakartaParts(value);
  if (!parts) return value;
  return `${parts.day}/${parts.month}/${parts.year}`;
}

export function formatTimeActivity(value: string): string {
  const parts = parseJakartaParts(value);
  if (!parts) return value;
  return `${parts.hour}:${parts.minute}:${parts.second} (GMT +7)`;
}

export function filterAndSortRows(
  rows: readonly AuditRow[],
  filters: AuditFilters,
  resolvedActorId?: string,
): AuditRow[] {
  const needle = filters.q.trim().toLowerCase();
  const filtered =
    needle && !resolvedActorId
      ? rows.filter((row) => {
          const haystack = [
            activityLabel(row.action),
            row.action,
            row.actor?.username ?? "",
            row.actor?.name ?? "",
            row.entityType,
            row.entityId ?? "",
          ]
            .join(" ")
            .toLowerCase();
          return haystack.includes(needle);
        })
      : [...rows];

  if (!filters.sortBy) return filtered;

  const direction = filters.order === "asc" ? 1 : -1;
  return filtered.sort((left, right) => {
    if (filters.sortBy === "activity") {
      return activityLabel(left.action).localeCompare(activityLabel(right.action)) * direction;
    }
    if (filters.sortBy === "username") {
      return usernameLabel(left.actor).localeCompare(usernameLabel(right.actor)) * direction;
    }
    return left.createdAt.localeCompare(right.createdAt) * direction;
  });
}
