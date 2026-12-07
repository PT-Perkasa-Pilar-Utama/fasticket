# 01 — API Conventions

**Version:** 0.1  
**Date:** 2026-12-07  
**Author:** Tech Lead  
**Status:** Draft for review  
**Phase:** Spec

Every resource file cites this document instead of restating transport rules.

## 1.1 Base Address

| Item | Value |
| --- | --- |
| Base path | `/api/v1` |
| Local origin | `http://localhost:3000` |
| Production origin | Same domain as the SPA; Nginx proxies `/api/` to the API |
| Health endpoints | `/healthz` and `/readyz`, outside `/api/v1` |
| Content type | `application/json`; `multipart/form-data` for uploads |
| API client | Eden Treaty with `credentials: "include"` |

## 1.2 Authentication

- Login sets an HttpOnly cookie named `ft_session`.
- Every authenticated request sends the cookie automatically; there is no Bearer token.
- The cookie is `Secure` in production and `SameSite=Lax`.
- Mutating requests must carry an `Origin` or `Referer` matching `CORS_ORIGINS`; otherwise the API returns `403 CSRF_REJECTED`.
- `GET /api/v1/auth/me` returns the current actor and permissions.

## 1.3 Success Envelope

Single resource:

~~~json
{
  "data": {
    "id": "7f1c2a6e-0d1b-4b8e-9f0a-3c5d7e9b1a2f"
  }
}
~~~

Collection:

~~~json
{
  "data": [
    { "id": "..." }
  ],
  "meta": {
    "page": 1,
    "pageSize": 20,
    "total": 42,
    "totalPages": 3
  }
}
~~~

- `201` returns the created resource.
- `204` has no body.
- `meta` appears only on collections.
- `X-Request-Id` is returned on every response for tracing.

## 1.4 Error Envelope

~~~json
{
  "error": {
    "code": "VALIDATION_ERROR",
    "message": "Periksa kembali field yang wajib diisi.",
    "fields": [
      { "field": "username", "message": "Username is Required" }
    ],
    "requestId": "req_01HX..."
  }
}
~~~

`code` is English and stable. `message` is user-facing Indonesian where the BA defines the copy; otherwise a short Indonesian sentence. `fields` is present only for field-level validation.

## 1.5 Status Codes

| Status | Meaning |
| --- | --- |
| 200 | Success with body |
| 201 | Resource created |
| 204 | Success without body |
| 400 | Malformed JSON or query |
| 401 | Missing, expired, or invalid session |
| 403 | Authenticated but not allowed, or CSRF rejected |
| 404 | Missing row or outside row scope |
| 409 | Duplicate, in use, or state conflict |
| 413 | Payload too large |
| 415 | Unsupported media type |
| 422 | Validation or illegal state transition |
| 429 | Rate limited |
| 500 | Unexpected server error |
| 503 | Dependency unavailable (database or storage) |

## 1.6 Error Codes

| Code | Status | Condition |
| --- | --- | --- |
| VALIDATION_ERROR | 422 | Field missing, malformed, or out of range |
| INVALID_CREDENTIALS | 401 | Wrong username or password |
| UNAUTHENTICATED | 401 | No session or expired |
| FORBIDDEN | 403 | Missing permission |
| CSRF_REJECTED | 403 | Origin or Referer not allowed |
| NOT_FOUND | 404 | Missing row or outside scope |
| DUPLICATE_USERNAME | 409 | Active username exists |
| DUPLICATE_EMAIL | 409 | Active email exists |
| USER_HAS_TICKETS | 409 | User created or was assigned a ticket |
| DIVISION_IN_USE | 409 | Division still has users |
| PROJECT_HAS_ACTIVE_TICKETS | 409 | Project has tickets not Done |
| CATEGORY_HAS_ACTIVE_TICKETS | 409 | Category has tickets not Done |
| ROLE_IN_USE | 409 | Users still reference the role |
| SYSTEM_ROLE | 409 | System role cannot be deleted |
| SELF_DELETE_FORBIDDEN | 409 | Admin tries to delete self |
| INVALID_TRANSITION | 422 | State machine rejects the move |
| INVALID_OR_EXPIRED_TOKEN | 422 | Reset token invalid, used, or expired |
| ATTACHMENT_TOO_LARGE | 422 | Combined upload above 10 MB |
| ATTACHMENT_TYPE | 422 | Not JPEG or PNG |
| RATE_LIMITED | 429 | Too many attempts |
| CONFLICT | 409 | Resource changed since read |
| INTERNAL_ERROR | 500 | Unexpected failure |
| SERVICE_UNAVAILABLE | 503 | Database or storage unavailable |

## 1.7 Pagination, Sorting, Filtering

| Parameter | Type | Default | Rules |
| --- | --- | --- | --- |
| page | integer | 1 | 1-based |
| pageSize | integer | 20 | 1 to 100; ticket list is fixed at 6 |
| sort | string | resource-specific | Allowed fields listed per resource |
| order | string | desc | asc or desc |

Unknown query parameters are rejected with `VALIDATION_ERROR`. Filters combine with AND.

## 1.8 Data Conventions

- IDs are UUID strings.
- Dates are `YYYY-MM-DD`; timestamps are ISO 8601 UTC.
- Timezone for display and ticket-code day is `Asia/Jakarta`.
- Nullable fields are returned as `null`, never omitted.
- Soft-deleted rows are excluded from every list and lookup.
- Enumerations are case-sensitive and match `06-data-model.md`.

## 1.9 Roles

| Role | Code |
| --- | --- |
| Admin | Admin |
| User | User |
| Agent | Agent |
| Head of Division | Head of Division |

Access lines name the role and the permission key. Row scope is defined in `../technical-specs/09-auth.md`.

## 1.10 Rate Limiting

| Operation | Limit |
| --- | --- |
| Login | 10 per 15 minutes per IP and username |
| Register | 5 per hour per IP |
| Forgot password | 3 per 15 minutes per email and IP |
| Other authenticated routes | 300 per minute per user |

A limited request returns `429 RATE_LIMITED` with `Retry-After` in seconds.

## 1.11 Uploads

- `multipart/form-data` only for ticket create and attachment endpoints.
- Combined file size 10 MB; Nginx allows 15 MB.
- Types: `image/jpeg`, `image/png`; content is sniffed.
- File fields are named `attachments` and may repeat.

## 1.12 Soft Delete

`DELETE` archives a resource by setting `deleted_at`. It returns `204`. Archived rows are excluded from lists and lookups. There is no restore endpoint in MVP.

## 1.13 Idempotency and Concurrency

- No idempotency keys in MVP. Clients disable the submit button while a create is in flight.
- Unique constraints are the final duplicate guard.
- State transitions check the current status; a stale action returns `409 CONFLICT` or `422 INVALID_TRANSITION`.