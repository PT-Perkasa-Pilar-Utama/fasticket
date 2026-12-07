# Spec Decision — Delete and Archive Policy

| Field | Content |
| --- | --- |
| **Decision** | **Soft delete** (`deleted_at`) for tickets, workflows, divisions, projects, categories, users, and roles. Archived rows are hidden from active lists; history and audit remain intact. |
| **Date** | 2026-12-07 |
| **Question** | Q-20 |
| **Decider** | Tech Lead (project owner) |

## Reason

US-18 requires an audit trail, and several ACs allow deletion only when no live reference exists (AC-01.14, AC-03.10, AC-04.12, AC-05.10). Soft delete satisfies both: the Delete action still removes a record from active use, while comments, attachments, ticket history, and audit rows keep pointing at a real row.

## Decision detail

| Entity | Delete rule |
| --- | --- |
| User | Reject if the user created or was assigned any ticket (AC-01.14). Otherwise set `deleted_at`, deactivate, and revoke all sessions. |
| Division | Reject if it still has users (AC-03.10). Otherwise soft delete. |
| Project | Reject if it has tickets with a status other than Done (AC-04.12). Otherwise soft delete. |
| Category | Reject if it has tickets with a status other than Done (AC-05.10). Otherwise soft delete. |
| Role | Reject if any user still references it. The four system roles cannot be deleted. |
| Ticket | Admin only; set `deleted_at`; hide from lists and dashboards; keep comments, attachments, and audit. |
| Workflow | Set `deleted_at`; execution log keeps a workflow name snapshot. |

- Active queries filter `deleted_at IS NULL`; the repository layer applies the filter by default.
- Username, email, and role name use partial unique indexes `WHERE deleted_at IS NULL` so a deleted identity can be recreated.
- Ticket codes remain globally unique even after archive.
- No restore UI in MVP; restoration is an operational action through the database or a future card.

## Rejected alternatives

| Alternative | Why rejected |
| --- | --- |
| Hard delete only when unreferenced | Closest to the ACs, but a category with only Done tickets could never be deleted, and audit joins would break. |
| Hard delete with cascade | Simple schema, but destroys comments, attachments, and audit history the BA explicitly needs. |
| Wait for BA | Blocks every master-data card; the policy is reversible and documented. |

## Challenge (presented before closing)

Soft delete adds discipline: every query must filter archived rows, and unique constraints become partial. A missed filter can leak archived data into a list. The Tech Lead accepted this with repository-level defaults, partial indexes, and tests for each list endpoint.

## Consequences

- Every soft-deletable table gets `deleted_at timestamptz null` and an index where lists filter on it.
- Auth and login queries filter `deleted_at IS NULL` and `is_active = true`.
- The audit trail and reports may include archived entities by name snapshot.
- Tests must cover archived records being excluded from lists and unable to authenticate.
