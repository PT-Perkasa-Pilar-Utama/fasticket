# 15 — Audit Trail

**Version:** 0.1  
**Date:** 2026-12-07  
**Author:** Tech Lead  
**Status:** Draft for review  
**Phase:** Spec

This document is the single source of truth for US-18 audit behavior. Other documents cite it instead of restating the event catalog.

## 15.1 Concern

Admins need an append-only record of activity with actor, action, entity, date, and time, filterable by date and actor. The trail must never contain passwords or tokens and must survive ticket and user archiving.

## 15.2 Decision Matrix

| Concern | Decision | Rationale |
| --- | --- | --- |
| Storage | `audit_logs` table | Same database, transactional, simple |
| Write model | Append-only; no update or delete API | Integrity |
| Actor | User ID, nullable for failed login | Failed attempts still matter |
| Timestamp | `created_at timestamptz` | Filters by date and time |
| Metadata | Small JSONB, no secrets | Context without schema churn |
| Retention | 24 months, monthly cleanup | \`[ASSUMED Q-13]\` |
| Query | Admin only, date range and actor filters | AC-18.02, AC-18.03 |
| Delivery | Best effort inside the business transaction | Do not block the user on audit failure? See 15.6 |

## 15.3 Event Catalog

| Action | Entity | When |
| --- | --- | --- |
| auth.login_succeeded | user | Successful login |
| auth.login_failed | user | Wrong credentials or inactive account |
| auth.logged_out | user | Logout |
| auth.password_reset_requested | user | Reset email requested |
| auth.password_reset_completed | user | Password changed through reset |
| user.created / user.updated / user.deleted | user | User CRUD |
| role.created / role.updated / role.deleted | role | Role CRUD |
| role.permissions_changed | role | Permission matrix saved |
| division.created / updated / deleted | division | Division CRUD |
| project.created / updated / deleted | project | Project CRUD |
| category.created / updated / deleted | category | Category CRUD |
| ticket.created | ticket | Ticket submitted |
| ticket.status_changed | ticket | Any legal transition |
| ticket.assigned | ticket | Assignee set |
| ticket.priority_changed | ticket | Priority set |
| ticket.comment_added | ticket | Comment submitted |
| ticket.attachment_added | ticket | Attachment uploaded |
| ticket.deleted | ticket | Admin archive |
| workflow.created / updated / deleted | workflow | Workflow CRUD |
| workflow.executed | workflow | Execution result |

## 15.4 Query Shape

~~~http
GET /api/audit?from=2026-01-01&to=2026-01-31&actorId=<uuid>&action=ticket.status_changed&page=1
~~~

Response: `items`, `page`, `pageSize`, `total`. Each item contains action, actor name, entity type, entity ID, metadata, IP, user agent, and timestamp. Only Admin can call it.

## 15.5 Retention and Cleanup

- Rows older than 24 months are deleted by a monthly job.
- The current year is never deleted.
- Archived users and tickets remain resolvable by the name snapshot in metadata.
- Backups retain audit rows according to backup retention even after cleanup.

## 15.6 Transaction Behavior

Audit writes are part of the business transaction where the database is already involved. If the audit insert fails, the business action fails too, because a ticket change without a trail violates US-18. The exception is failed login: the request is rejected before a transaction, and the audit insert is best effort.

## 15.7 Performance

| Operation | Target |
| --- | --- |
| Insert | under 5 ms |
| Filtered query | p95 200 ms |
| Monthly cleanup | under 30 seconds for the deleted range |

## 15.8 Security

- Audit queries are Admin only.
- Metadata never contains passwords, tokens, cookies, or full request bodies.
- IP and user agent come from trusted proxy headers only.
- The table has no update or delete endpoint.
- Direct database access is limited to operators.

## 15.9 Component Contract

~~~ts
export interface AuditService {
  record(event: {
    actorUserId: string | null;
    action: string;
    entityType: string;
    entityId: string | null;
    metadata?: Record<string, unknown>;
    ipAddress?: string;
    userAgent?: string;
  }): Promise<void>;

  list(actor: Actor, filters: {
    from?: string;
    to?: string;
    actorId?: string;
    action?: string;
    page: number;
  }): Promise<Page<AuditRow>>;
}
~~~

## 15.10 What This Does NOT Do

- No SIEM or external log shipping.
- No CSV export.
- No tamper-evident hash chain.
- No real-time audit stream.
- No per-field diff history; metadata holds the meaningful change.

## 15.11 Cross-References

| Concern | Source |
| --- | --- |
| Table definition | `06-data-model.md` section 6.3 |
| Auth events | `09-auth.md` section 9.5 |
| NFR retention | `08-nfr.md` section 8.7 |
| Acceptance criteria | AC-18.01 to AC-18.04 |

## 15.12 Open Follow-Ups

1. Confirm the 24-month retention with legal or compliance.
2. Decide whether failed-login rows need a separate retention.
3. Add export only if an audit request requires it.