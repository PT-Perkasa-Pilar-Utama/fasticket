import type { PermissionModule } from "@fasticket/shared";
import { forbiddenError, unauthenticatedError } from "./errors";
import { assertCsrfOrigin, extractCookieValue, SESSION_COOKIE_NAME } from "./http";

export interface Actor {
  userId: string;
  roleId: string;
  roleName: string;
  divisionId: string;
  permissions: ReadonlySet<string>;
}

export type SessionResolver = (rawToken: string) => Promise<Actor | null>;

export async function authenticateRequest(
  request: Request,
  resolveSession: SessionResolver,
): Promise<Actor> {
  assertCsrfOrigin(request);
  const rawToken = extractCookieValue(request.headers.get("cookie"), SESSION_COOKIE_NAME);
  if (!rawToken) {
    throw unauthenticatedError();
  }
  const actor = await resolveSession(rawToken);
  if (!actor) {
    throw unauthenticatedError();
  }
  return actor;
}

export async function authorizeRequest(
  request: Request,
  module: PermissionModule,
  action: string,
  resolveSession: SessionResolver,
): Promise<Actor> {
  const actor = await authenticateRequest(request, resolveSession);
  const requiredKey = `${module}.${action}`;
  if (!actor.permissions.has(requiredKey)) {
    throw forbiddenError();
  }
  return actor;
}
