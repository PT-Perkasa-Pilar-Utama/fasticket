# 13 — Search and Filter

**Version:** 0.1  
**Date:** 2026-12-07  
**Author:** Tech Lead  
**Status:** Draft for review  
**Phase:** Spec

This document is the single source of truth for ticket list filters, dashboard search, and ticket-code monitoring. Other documents cite it instead of restating the query rules.

## 13.1 Concern

Users need to find tickets by status, category, division, priority, and free text, and to check a ticket by code. The search must respect row scope and stay within the latency budget without an external search engine.

## 13.2 Decision Matrix

| Concern | Decision | Rationale |
| --- | --- | --- |
| Engine | PostgreSQL with `pg_trgm` | No extra service; volume is small |
| Free text | `ILIKE '%term%'` on title, description, and ticket_code | Simple, predictable, matches AC-10.01 |
| Code lookup | Exact match after trim and uppercase | AC-16.03 uses a full code |
| Filters | status, categoryId, divisionId, priority | AC-10.02 to AC-10.05 |
| Sort | createdAt, updatedAt, priority, status | AC-10.03 |
| Order | newest first, oldest first | AC-10.04 |
| Pagination | page size 6, page number | AC-09.05 |
| Empty state | "Tidak ada tiket untuk ditampilkan" | AC-09.06 |
| Scope | Row-scope predicate is mandatory | Prevent IDOR and count leaks |
| Dashboard recent | 10 newest scoped tickets | AC-15.02 |

## 13.3 Request Shape

~~~http
GET /api/tickets?q=email&status=Open&categoryId=<uuid>&divisionId=<uuid>&priority=High&sortBy=createdAt&order=desc&page=1&pageSize=6
~~~

| Parameter | Type | Rules |
| --- | --- | --- |
| q | string | Trimmed, max 120 characters; empty means no text filter |
| status | string | One of the six statuses; empty or `All` means no filter |
| categoryId | uuid | Must be an active category |
| divisionId | uuid | Must be an active division |
| priority | string | Low, Medium, High, Urgent |
| sortBy | string | createdAt, updatedAt, priority, status |
| order | string | asc, desc |
| page | integer | 1-based, default 1 |
| pageSize | integer | Fixed at 6 for the ticket list |

The response contains `items`, `page`, `pageSize`, `total`, and `totalPages`. `total` is computed with the same scope predicate.

## 13.4 Indexes

| Index | Definition | Use |
| --- | --- | --- |
| tickets_code_unique | unique (ticket_code) | Exact lookup |
| tickets_status_idx | (status) | Status filter |
| tickets_division_idx | (destination_division_id) | Division filter and scope |
| tickets_creator_idx | (created_by_id) | User scope |
| tickets_assignee_idx | (assignee_id) | Agent scope |
| tickets_created_idx | (created_at desc) | Default sort and recent |
| tickets_title_trgm | GIN (title gin_trgm_ops) | Free text |
| tickets_description_trgm | GIN (description gin_trgm_ops) | Free text |
| tickets_code_trgm | GIN (ticket_code gin_trgm_ops) | Partial code search |

## 13.5 Scope Predicate

~~~ts
function ticketScope(actor: Actor): SQL {
  if (actor.role === "Admin") return sql`true`;
  if (actor.role === "Head of Division") {
    return sql`(destination_division_id = ${actor.divisionId} OR created_by_id = ${actor.id})`;
  }
  if (actor.role === "Agent") {
    return sql`(assignee_id = ${actor.id} OR created_by_id = ${actor.id})`;
  }
  return sql`created_by_id = ${actor.id}`;
}
~~~

The helper is applied before filters and before counting. A client-supplied `divisionId` narrows the result; it never widens the scope.

## 13.6 Performance

| Query | Target |
| --- | --- |
| List without text | p95 80 ms |
| List with text | p95 150 ms |
| Exact code lookup | p95 20 ms |
| Dashboard aggregates | p95 200 ms |
| Count query | under 50 ms |

If a query exceeds the target, inspect the plan, add a composite index, or reduce the scanned range. No search query may run without a limit.

## 13.7 Security

- Row scope is applied to items and total counts.
- A code lookup outside scope returns the same "not found or no access" message (AC-16.05).
- `q` is parameterized; no SQL string interpolation.
- Search results never expose archived rows.
- Rate limiting applies to the search endpoint if abuse appears; no separate quota in MVP.

## 13.8 Component Contract

~~~text
apps/api/src/modules/tickets/
├─ query.ts          # scope predicate, filters, sort, pagination
├─ repository.ts     # Drizzle query builder
└─ query.test.ts
~~~

## 13.9 What This Does NOT Do

- No relevance ranking or fuzzy scoring.
- No stemming, synonyms, or typo tolerance.
- No saved filters or shareable search links.
- No search across comments or attachments.
- No external search cluster.

## 13.10 Cross-References

| Concern | Source |
| --- | --- |
| Ticket visibility | `09-auth.md` section 9.2 |
| Ticket fields | `06-data-model.md` section 6.3 |
| NFR targets | `08-nfr.md` section 8.3 |
| Acceptance criteria | AC-09.05, AC-10.01 to AC-10.05, AC-16.03 to AC-16.05 |

## 13.11 Open Follow-Ups

1. `[ASSUMED Q-25]` Free text covers title, description, and code. Confirm with the BA whether comments should be searchable.
2. Add a composite index `(destination_division_id, status, created_at)` if the division filter is common.
3. Add typo tolerance only if users report missed searches.