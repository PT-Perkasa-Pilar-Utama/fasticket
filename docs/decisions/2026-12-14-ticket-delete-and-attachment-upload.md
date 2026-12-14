# Ticket delete and post-create attachment upload

**Date:** 2026-12-14  
**Status:** Accepted  
**Owner:** Tech Lead

## Decision

Implement both operations that previously sat as ambiguous `TODO` rows in the API tracker:

1. `DELETE /api/v1/tickets/:id` archives a ticket with a soft delete and records `ticket.deleted`.
2. `POST /api/v1/tickets/:id/attachments` adds JPG/JPEG/PNG files to an existing ticket, enforces the 10 MB total with existing attachments, and records `ticket.attachment_added`.

## Context

`docs/api-specs/_index.md` listed both operations as `TODO`, while the contract already defined them:

- `06-tickets.md` section 6.13 defines the archive delete. It has no dedicated acceptance criterion; the permission matrix already grants `ticket.delete` to Admin (`Q-27`).
- `07-ticket-activity.md` section 7.5 defines the post-create upload and traces it to US-08; AC-08.05, AC-08.08, and AC-08.09.

Leaving them as `TODO` made the tracker ambiguous after every other domain operation reached `OK`. The Tech Lead chose to implement both rather than close them as out of scope.

## Implementation

- `DELETE /api/v1/tickets/:id` requires `ticket.delete` and the Admin role, soft deletes `tickets.deleted_at`, keeps comments, attachments, and audit rows, and returns `204`.
- `POST /api/v1/tickets/:id/attachments` requires `ticket.update` plus ticket row scope, sniffs JPEG/PNG bytes, rejects a combined size above `ATTACHMENT_MAX_TOTAL_BYTES` (10 MB), writes files under the ticket folder, inserts metadata in one transaction, and removes written files when the insert fails.
- Both operations are covered by `apps/api/src/modules/tickets/ticket-attachments-delete.test.ts`.
- `Q-27` is resolved. The remaining open assumption `Q-28` concerns audit/reporting permission keys, not these operations.

## Consequences

- `docs/api-specs/_index.md` marks both operations `OK`.
- The API tracker no longer contains an ambiguous `TODO` for ticket delete or post-create upload.
- The frontend does not add a delete button or post-create upload control because no AC requires one; the operations are available to the typed client and future UI work.