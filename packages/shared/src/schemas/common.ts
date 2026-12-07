import { type Static, Type } from "@sinclair/typebox";

export const UUID_PATTERN =
  "^[0-9a-fA-F]{8}-[0-9a-fA-F]{4}-[0-9a-fA-F]{4}-[0-9a-fA-F]{4}-[0-9a-fA-F]{12}$";

export const ISO_DATE_PATTERN = "^\\d{4}-\\d{2}-\\d{2}$";

export const EMAIL_PATTERN = "^[^\\s@]+@[^\\s@]+\\.[^\\s@]+$";

export const DEFAULT_PAGE = 1;
export const DEFAULT_PAGE_SIZE = 20;
export const MAX_PAGE_SIZE = 100;

export const PASSWORD_MIN_LENGTH = 8;
export const PASSWORD_MAX_LENGTH = 128;

export const SORT_ORDERS = ["asc", "desc"] as const;
export type SortOrder = (typeof SORT_ORDERS)[number];

export const ERROR_CODES = {
  VALIDATION_ERROR: "VALIDATION_ERROR",
  INVALID_CREDENTIALS: "INVALID_CREDENTIALS",
  UNAUTHENTICATED: "UNAUTHENTICATED",
  FORBIDDEN: "FORBIDDEN",
  CSRF_REJECTED: "CSRF_REJECTED",
  NOT_FOUND: "NOT_FOUND",
  DUPLICATE_USERNAME: "DUPLICATE_USERNAME",
  DUPLICATE_EMAIL: "DUPLICATE_EMAIL",
  USER_HAS_TICKETS: "USER_HAS_TICKETS",
  DIVISION_IN_USE: "DIVISION_IN_USE",
  PROJECT_HAS_ACTIVE_TICKETS: "PROJECT_HAS_ACTIVE_TICKETS",
  CATEGORY_HAS_ACTIVE_TICKETS: "CATEGORY_HAS_ACTIVE_TICKETS",
  ROLE_IN_USE: "ROLE_IN_USE",
  SYSTEM_ROLE: "SYSTEM_ROLE",
  SELF_DELETE_FORBIDDEN: "SELF_DELETE_FORBIDDEN",
  INVALID_TRANSITION: "INVALID_TRANSITION",
  INVALID_OR_EXPIRED_TOKEN: "INVALID_OR_EXPIRED_TOKEN",
  ATTACHMENT_TOO_LARGE: "ATTACHMENT_TOO_LARGE",
  ATTACHMENT_TYPE: "ATTACHMENT_TYPE",
  RATE_LIMITED: "RATE_LIMITED",
  CONFLICT: "CONFLICT",
  INTERNAL_ERROR: "INTERNAL_ERROR",
  SERVICE_UNAVAILABLE: "SERVICE_UNAVAILABLE",
} as const;

export type ErrorCode = (typeof ERROR_CODES)[keyof typeof ERROR_CODES];

export const UuidStringSchema = Type.String({ pattern: UUID_PATTERN });

export const IsoDateStringSchema = Type.String({ pattern: ISO_DATE_PATTERN });

export const IdParamSchema = Type.Object(
  {
    id: UuidStringSchema,
  },
  { additionalProperties: false },
);
export type IdParam = Static<typeof IdParamSchema>;

export const SortOrderSchema = Type.Union([Type.Literal("asc"), Type.Literal("desc")]);

export interface PaginationMeta {
  page: number;
  pageSize: number;
  total: number;
  totalPages: number;
}

export interface ApiSuccess<T> {
  data: T;
}

export interface ApiCollection<T> {
  data: T[];
  meta: PaginationMeta;
}

export interface ApiFieldError {
  field: string;
  message: string;
}

export interface ApiErrorBody {
  code: ErrorCode;
  message: string;
  fields?: ApiFieldError[];
  requestId: string;
}

export interface ApiErrorEnvelope {
  error: ApiErrorBody;
}

export function buildPaginationMeta(page: number, pageSize: number, total: number): PaginationMeta {
  return {
    page,
    pageSize,
    total,
    totalPages: total === 0 ? 0 : Math.ceil(total / pageSize),
  };
}
