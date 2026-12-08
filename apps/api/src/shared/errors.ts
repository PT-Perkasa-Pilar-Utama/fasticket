import { type ApiFieldError, ERROR_CODES, type ErrorCode } from "@fasticket/shared";

export class DomainError extends Error {
  constructor(
    readonly code: ErrorCode,
    readonly status: number,
    message: string,
    readonly fields?: ApiFieldError[],
    readonly retryAfterSeconds?: number,
  ) {
    super(message);
    this.name = "DomainError";
  }
}

export function validationError(message: string, fields?: ApiFieldError[]): DomainError {
  return new DomainError(ERROR_CODES.VALIDATION_ERROR, 422, message, fields);
}

export function notFoundError(message = "Data tidak ditemukan."): DomainError {
  return new DomainError(ERROR_CODES.NOT_FOUND, 404, message);
}

export function unauthenticatedError(
  message = "Sesi tidak valid atau telah berakhir.",
): DomainError {
  return new DomainError(ERROR_CODES.UNAUTHENTICATED, 401, message);
}

export function forbiddenError(message = "Anda tidak memiliki izin untuk aksi ini."): DomainError {
  return new DomainError(ERROR_CODES.FORBIDDEN, 403, message);
}

export function csrfRejectedError(): DomainError {
  return new DomainError(
    ERROR_CODES.CSRF_REJECTED,
    403,
    "Permintaan ditolak karena origin tidak valid.",
  );
}

export function rateLimitedError(retryAfterSeconds: number): DomainError {
  return new DomainError(
    ERROR_CODES.RATE_LIMITED,
    429,
    "Terlalu banyak percobaan. Silakan coba lagi nanti.",
    undefined,
    retryAfterSeconds,
  );
}

function readStringProp(obj: object, key: string): string | null {
  if (!(key in obj)) return null;
  const value = (obj as Record<string, unknown>)[key];
  return typeof value === "string" ? value : null;
}

function readErrorCandidate(error: unknown): object | null {
  if (typeof error !== "object" || error === null) return null;
  if (readStringProp(error, "code") !== null) return error;
  if ("cause" in error) {
    const cause = (error as Record<string, unknown>).cause;
    if (typeof cause === "object" && cause !== null && readStringProp(cause, "code") !== null) {
      return cause;
    }
  }
  return null;
}

export function getPgErrorInfo(error: unknown): { code: string; constraint: string | null } | null {
  const candidate = readErrorCandidate(error);
  if (!candidate) return null;
  const code = readStringProp(candidate, "code");
  if (!code) return null;
  const constraint =
    readStringProp(candidate, "constraint_name") ?? readStringProp(candidate, "constraint");
  return { code, constraint };
}
