# 12 — System

**Version:** 0.1  
**Date:** 2026-12-07  
**Author:** Tech Lead  
**Status:** Draft for review  
**Phase:** Spec

Operational endpoints. They are outside `/api/v1`. The reset route is registered only in non-production environments.

## 12.1 `GET /healthz`

**Purpose:** liveness probe.

**Access:** public through Nginx.

**Input:** none.

**Behavior:** return immediately while the process is alive. No database, storage, or SMTP check.

**Output:** `200` with `{ "status": "ok" }`.

**Errors:** none under normal operation.

**Traceability:** deployment requirement (Gate 0.7).

## 12.2 `GET /readyz`

**Purpose:** readiness and dependency status.

**Access:** public through Nginx; the response contains no secrets.

**Input:** none.

**Behavior:** check the database with `SELECT 1`, read free space for `UPLOAD_DIR`, and report whether SMTP is configured. Database and storage failures return `503`; SMTP is informational and does not fail readiness.

**Output:** `200`:

~~~json
{
  "status": "ready",
  "checks": {
    "database": { "status": "ok", "latencyMs": 3 },
    "storage": { "status": "ok", "freeBytes": 32212254720 },
    "smtp": { "status": "configured" }
  }
}
~~~

`503` uses the same shape with `"status": "not-ready"` and the failing check set to `"failed"`.

**Errors:** `503` with `SERVICE_UNAVAILABLE` semantics; no error envelope because this is an operations endpoint.

**Traceability:** deployment requirement (Gate 0.7); `../technical-specs/07-security.md` SEC-42.

## 12.3 `POST /__test/reset-state`

**Purpose:** reset the database to a known seed for QA and automated tests.

**Access:** only registered when `APP_ENV` is `dev`, `test`, or `staging`. Requires header `x-reset-token` equal to `RESET_STATE_TOKEN`. In production the route does not exist and returns `404` from the router, not from this handler.

**Input:**

| Field | Type | Required | Notes |
| --- | --- | --- | --- |
| profile | string | yes | `dev` or `qa` |

**Behavior:**

1. Verify the reset token; missing or wrong returns `403 FORBIDDEN`.
2. Run pending migrations.
3. Truncate data tables in dependency order; keep the migration ledger.
4. Apply the selected seed.
5. Return row counts.

Runs synchronously; the endpoint is not exposed to ordinary users and is never mounted in production.

**Output:** `200`:

~~~json
{
  "data": {
    "profile": "qa",
    "seeded": true,
    "tables": {
      "users": 12,
      "tickets": 60,
      "roles": 4
    }
  }
}
~~~

**Errors:** `FORBIDDEN` (bad token), `VALIDATION_ERROR` (unknown profile), `500` (migration or seed failure).

**Traceability:** `../technical-specs/11-environment-configuration.md`; SEC-43.