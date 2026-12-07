# 10 — Audit Trail

**Version:** 0.1  
**Date:** 2026-12-07  
**Author:** Tech Lead  
**Status:** Draft for review  
**Phase:** Spec

Read-only audit API. The event catalog and retention live in `../technical-specs/15-audit-trail.md`.

## 10.1 Audit DTO

| Field | Type | Notes |
| --- | --- | --- |
| id | uuid | |
| actor | object or null | `{ id, name, username }`; null for failed login |
| action | string | Example: `ticket.status_changed` |
| entityType | string | ticket, user, role, division, project, category, workflow |
| entityId | uuid or null | |
| metadata | object or null | Small, no secrets |
| ipAddress | string or null | From trusted proxy |
| userAgent | string or null | |
| createdAt | timestamp | |

## 10.2 `GET /api/v1/audit`

**Purpose:** browse the audit trail for compliance and troubleshooting.

**Access:** Admin role only. The BA permission matrix has no `audit` key, so the route checks the role directly (`[ASSUMED Q-28]`).

**Input (query):**

| Field | Type | Required | Notes |
| --- | --- | --- | --- |
| from | date | no | Start of range, inclusive |
| to | date | no | End of range, inclusive |
| actorId | uuid | no | Filter by actor |
| action | string | no | Exact action |
| entityType | string | no | |
| entityId | uuid | no | |
| page | integer | no | Default 1 |
| pageSize | integer | no | Default 50, max 200 |
| order | string | no | asc, desc; default desc |

**Behavior:** build the predicate, count, select, join the actor name. No update or delete endpoint exists. The current year is never removed by cleanup.

**Output:** `200` collection with `meta`.

**Errors:** `FORBIDDEN`, `VALIDATION_ERROR`, `UNAUTHENTICATED`.

**Traceability:** US-18; AC-18.01 to AC-18.04.