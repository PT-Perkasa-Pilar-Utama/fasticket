import { env } from "./env";
import { csrfRejectedError } from "./errors";

export const SESSION_COOKIE_NAME = "ft_session";

const MUTATING_METHODS = new Set(["POST", "PUT", "PATCH", "DELETE"]);

export interface RequestMeta {
  requestId: string;
  ipAddress: string | null;
  userAgent: string | null;
}

export function createRequestId(): string {
  return `req_${crypto.randomUUID().replaceAll("-", "")}`;
}

export function extractCookieValue(cookieHeader: string | null, name: string): string | null {
  if (!cookieHeader) return null;
  const prefix = `${name}=`;
  for (const part of cookieHeader.split(";")) {
    const trimmed = part.trim();
    if (trimmed.startsWith(prefix)) {
      const value = trimmed.slice(prefix.length).trim();
      return value.length > 0 ? value : null;
    }
  }
  return null;
}

export function extractClientIp(request: Request): string | null {
  if (!env.TRUST_PROXY) return null;
  const realIp = request.headers.get("x-real-ip")?.trim();
  if (realIp) return realIp;
  const forwarded = request.headers.get("x-forwarded-for");
  if (!forwarded) return null;
  const first = forwarded.split(",")[0]?.trim();
  return first && first.length > 0 ? first : null;
}

export function extractRequestMeta(request: Request, requestId: string): RequestMeta {
  return {
    requestId,
    ipAddress: extractClientIp(request),
    userAgent: request.headers.get("user-agent"),
  };
}

function extractOriginFromHeader(request: Request): string | null {
  const origin = request.headers.get("origin")?.trim();
  if (origin) return origin;
  const referer = request.headers.get("referer")?.trim();
  if (!referer) return null;
  try {
    return new URL(referer).origin;
  } catch {
    return null;
  }
}

export function assertCsrfOrigin(request: Request): void {
  if (!MUTATING_METHODS.has(request.method.toUpperCase())) return;
  const requestOrigin = extractOriginFromHeader(request);
  if (!requestOrigin || !env.CORS_ORIGINS.includes(requestOrigin)) {
    throw csrfRejectedError();
  }
}
