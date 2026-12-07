# 11 — Reporting

**Version:** 0.1  
**Date:** 2026-12-07  
**Author:** Tech Lead  
**Status:** Draft for review  
**Phase:** Spec

Dashboard aggregates. No new tables; reads through the Tickets and Organization services. See `../technical-specs/05-module-definitions.md` section 5.8.

## 11.1 `GET /api/v1/dashboard`

**Purpose:** return the dashboard summary for the current actor.

**Access:** authenticated. No `reporting` permission key exists in the BA matrix; scope is enforced by the ticket predicate (`[ASSUMED Q-28]`).

**Input:** none.

**Behavior:**

1. Build the ticket row-scope predicate.
2. Count total tickets in scope.
3. Group counts by status.
4. Group counts by destination division.
5. Select the 10 newest scoped tickets.
6. Return the summary. Counts must match the tickets the actor can see (AC-15.04).

**Output:**

~~~json
{
  "data": {
    "total": 42,
    "byStatus": {
      "Open": 4,
      "Acknowledged": 2,
      "In Progress": 8,
      "Pending": 3,
      "Fixed": 5,
      "Done": 20
    },
    "byDivision": [
      { "division": { "id": "...", "name": "Infrastructure" }, "count": 15 }
    ],
    "recentTickets": [
      {
        "id": "...",
        "code": "TKT-20260205-0001",
        "title": "Pembuatan Email PPU",
        "status": "Open",
        "category": { "id": "...", "name": "New Email Creation" },
        "project": null,
        "createdAt": "2026-02-05T08:00:00.000Z"
      }
    ]
  }
}
~~~

`recentTickets` contains at most 10 rows (AC-15.02).

**Errors:** `UNAUTHENTICATED`, `SERVICE_UNAVAILABLE`.

**Traceability:** US-15; AC-15.01 to AC-15.04.

## 11.2 Related Read

Ticket-code monitoring is `GET /api/v1/tickets/by-code/:code` in `06-tickets.md`, because it shares the ticket scope and detail rules.