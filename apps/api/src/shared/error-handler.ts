import { type ApiErrorEnvelope, type ApiFieldError, ERROR_CODES } from "@fasticket/shared";
import { DomainError } from "./errors";

const FIELD_LABELS: Record<string, string> = {
  username: "Username",
  name: "Name",
  email: "Email",
  password: "Password",
  divisionId: "Division",
  roleId: "Role",
  startDate: "Start Date",
  endDate: "End Date",
  permissionKeys: "Permissions",
};

const REQUIRED_FIELD_MESSAGES: Record<string, string> = {
  divisionId: "Please select your division",
  destinationDivisionId: "Destination Division is Required",
};

interface ElysiaValidationItem {
  path?: string;
  message?: string;
  value?: unknown;
  schema?: { error?: string };
}

function isMissingRequiredError(item: ElysiaValidationItem, rawMessage: string): boolean {
  if (rawMessage.includes("Expected required property")) return true;
  if (rawMessage.includes("Expected string length greater or equal to 1")) return true;
  if (rawMessage === "Expected string" && (item.value === undefined || item.value === null)) {
    return true;
  }
  return false;
}

function formatFieldError(item: ElysiaValidationItem): ApiFieldError {
  const rawPath = item.path ?? "";
  const field = rawPath.startsWith("/") ? rawPath.slice(1) : rawPath;
  const label = FIELD_LABELS[field] ?? (field || "field");
  const rawMessage = item.message ?? "Invalid value";

  if (isMissingRequiredError(item, rawMessage)) {
    const customRequired = REQUIRED_FIELD_MESSAGES[field];
    return { field: field || "body", message: customRequired ?? `${label} is Required` };
  }

  return { field: field || "body", message: rawMessage };
}

function extractValidationFields(error: unknown): ApiFieldError[] {
  if (typeof error !== "object" || error === null || !("all" in error)) {
    return [];
  }
  const all = (error as { all?: unknown }).all;
  if (!Array.isArray(all)) return [];

  const seen = new Set<string>();
  const fields: ApiFieldError[] = [];
  for (const entry of all) {
    if (typeof entry !== "object" || entry === null) continue;
    const formatted = formatFieldError(entry as ElysiaValidationItem);
    if (seen.has(formatted.field)) continue;
    seen.add(formatted.field);
    fields.push(formatted);
  }
  return fields;
}

export function buildErrorResponse(
  code: string | number,
  error: unknown,
  requestId: string,
): { status: number; body: ApiErrorEnvelope; retryAfterSeconds?: number } {
  if (error instanceof DomainError) {
    return {
      status: error.status,
      ...(error.retryAfterSeconds !== undefined
        ? { retryAfterSeconds: error.retryAfterSeconds }
        : {}),
      body: {
        error: {
          code: error.code,
          message: error.message,
          ...(error.fields ? { fields: error.fields } : {}),
          requestId,
        },
      },
    };
  }

  if (code === "VALIDATION") {
    const fields = extractValidationFields(error);
    return {
      status: 422,
      body: {
        error: {
          code: ERROR_CODES.VALIDATION_ERROR,
          message: "Periksa kembali field yang wajib diisi.",
          ...(fields.length > 0 ? { fields } : {}),
          requestId,
        },
      },
    };
  }

  if (code === "PARSE") {
    return {
      status: 400,
      body: {
        error: {
          code: ERROR_CODES.VALIDATION_ERROR,
          message: "Format request tidak valid.",
          requestId,
        },
      },
    };
  }

  if (code === "NOT_FOUND") {
    return {
      status: 404,
      body: {
        error: {
          code: ERROR_CODES.NOT_FOUND,
          message: "Resource tidak ditemukan.",
          requestId,
        },
      },
    };
  }

  console.error({ requestId, error });
  return {
    status: 500,
    body: {
      error: {
        code: ERROR_CODES.INTERNAL_ERROR,
        message: "Terjadi kesalahan pada server.",
        requestId,
      },
    },
  };
}
