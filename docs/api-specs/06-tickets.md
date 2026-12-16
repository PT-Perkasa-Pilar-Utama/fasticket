# 06 — Tickets

**Version:** 0.1  
**Date:** 2026-12-07  
**Author:** Tech Lead  
**Status:** Draft for review  
**Phase:** Spec

The ticket lifecycle and its reference data. Ticket operations use `/api/v1/tickets`; ticket reference option operations use `/api/v1/ticket-options`. See `01-conventions.md` and `../technical-specs/06-data-model.md` section 6.4 for the state machine.

## 6.1 Ticket DTO

| Field | Type | Notes |
| --- | --- | --- |
| id | uuid | |
| code | string | `TKT-YYYYMMDD-NNNN` |
| title | string | |
| description | string | |
| status | enum | Open, Acknowledged, In Progress, Pending, Fixed, Done |
| priority | enum | Low, Medium, High, Urgent |
| category | object | `{ id, name }` |
| project | object or null | `{ id, name }` |
| destinationDivision | object | `{ id, name }` |
| createdBy | object | `{ id, name, username }` |
| assignee | object or null | `{ id, name, username }` |
| pending | object or null | `{ estimate, range, reason, pendingAt }` |
| attachmentCount | integer | |
| attachments | array (detail only) | `[{ id, originalName, mimeType, sizeBytes }]`; included on `GET /api/v1/tickets/:id` and `POST /api/v1/tickets/:id/acknowledge` (`[]` when empty), omitted on list responses; never exposes `storageKey` or `sha256` |
| commentCount | integer | |
| acknowledgedAt, fixedAt, doneAt | timestamp or null | |
| createdAt, updatedAt | timestamp | |

## 6.2 `POST /api/v1/tickets`

**Purpose:** create a ticket with optional attachments.

**Access:** both `ticket.create` and a role in User, Agent, Head of Division. Admin must receive `403 FORBIDDEN` even when its permission set contains `ticket.create`.

This create-only restriction follows the user-relayed Tech Lead revision for US-08. It does not alter the access policy for other ticket operations. Backend enforcement and acceptance evidence are required from BE-S1-08 before FE-S1-08 is ready to merge.

**Content type:** `multipart/form-data`.

**Input:**

| Field | Type | Required | Notes |
| --- | --- | --- | --- |
| title | string | yes | 3 to 200 |
| description | string | yes | 1 to 10,000 |
| categoryId | uuid | yes | Active category |
| destinationDivisionId | uuid | yes | Active division |
| projectId | uuid | no | Active project |
| attachments | file[] | no | JPG/PNG, combined 10 MB |

**Behavior:**

1. Validate fields and references (AC-08.07).
2. Validate attachments by content sniffing and total size (AC-08.08, AC-08.09).
3. Write validated attachment files to storage outside the database transaction (cleaning up files on failure, with an orphan-file cleanup job for crash recovery).
4. Start a transaction.
5. Increment the daily counter and build the code (section 6.5 of the data model).
6. Insert the ticket with status Open and priority Medium.
7. Insert attachment metadata rows referencing the stored files.
8. Insert a notification for the destination division lead.
9. Audit `ticket.created` and commit the transaction (deleting pre-written files if the transaction fails).
10. Emit `ticket.created`; run workflows after commit.
11. Return `201` with the code for the modal (AC-08.02).

**Output:** `201` with `{ data: Ticket DTO }`; the modal shows `code` and a copy button (AC-08.03).

**Errors:** `VALIDATION_ERROR`, `ATTACHMENT_TYPE`, `ATTACHMENT_TOO_LARGE`, `NOT_FOUND`, `FORBIDDEN`.

**Traceability:** US-08, AC-08.01 to AC-08.09.

## 6.3 `GET /api/v1/tickets`

**Purpose:** list tickets visible to the actor with filters and pagination.

**Access:** `ticket.read`; row scope applies.

**Input (query):**

| Field | Type | Required | Notes |
| --- | --- | --- | --- |
| q | string | no | Title, description, code |
| status | enum | no | One status; omit for all |
| categoryId | uuid | no | |
| divisionId | uuid | no | Narrows within scope |
| priority | enum | no | |
| sort | string | no | createdAt, updatedAt, priority, status |
| order | string | no | asc, desc; default desc |
| page | integer | no | Default 1 |
| pageSize | integer | no | Fixed at 6 for this endpoint |

**Behavior:** apply the row-scope predicate, filters, sort, page. Count with the same predicate. Empty result returns an empty array and the UI shows "Tidak ada tiket untuk ditampilkan" (AC-09.06).

**Output:** `200` collection with `meta`.

**Errors:** `FORBIDDEN`, `VALIDATION_ERROR`, `UNAUTHENTICATED`.

**Traceability:** US-09, US-10; AC-09.01 to AC-09.07, AC-10.01 to AC-10.05.

## 6.4 `GET /api/v1/tickets/:id`

**Purpose:** read ticket detail.

**Access:** `ticket.read`; row scope applies.

**Behavior:** load ticket, category, project, divisions, creator, assignee, counts, and attachment metadata (`id`, `originalName`, `mimeType`, `sizeBytes`, ordered by upload time; empty array when none; never exposes `storageKey` or `sha256`). Return 404 when the row is outside scope, to avoid revealing existence. No status change on read; the UI calls acknowledge when a Head of Division opens an Open ticket (AC-11.04).

**Output:** `200` Ticket DTO.

**Errors:** `NOT_FOUND`, `FORBIDDEN`.

**Traceability:** US-11; AC-11.01 to AC-11.04, AC-11.10.

## 6.5 `GET /api/v1/tickets/by-code/:code`

**Purpose:** monitor a ticket by code.

**Access:** `ticket.read`; row scope applies.

**Input:** path `code` matching `TKT-\d{8}-\d{4}`.

**Behavior:** normalize uppercase, lookup, apply scope. Return `404 NOT_FOUND` with "Tiket tidak ditemukan atau Anda tidak memiliki akses" when missing or out of scope (AC-16.04, AC-16.05).

**Output:** `200` with a compact DTO: code, title, status, category, from division, to division, lastUpdatedAt.

**Errors:** `NOT_FOUND`, `VALIDATION_ERROR`, `FORBIDDEN`.

**Traceability:** US-16; AC-16.03 to AC-16.05.

## 6.6 `POST /api/v1/tickets/:id/acknowledge`

**Purpose:** move Open to Acknowledged when the destination Head of Division opens the ticket.

**Access:** Head of Division of the destination division or Admin; `ticket.update`.

**Input:** none.

**Behavior:** guard `status = Open`; set `acknowledged_at`; status Acknowledged; audit `ticket.status_changed`; emit event. Idempotent when already Acknowledged.

**Output:** `200` Ticket DTO.

**Errors:** `INVALID_TRANSITION`, `CONFLICT`, `FORBIDDEN`, `NOT_FOUND`.

**Traceability:** US-11, AC-11.04.

## 6.7 `POST /api/v1/tickets/:id/assign`

**Purpose:** assign an Agent in the destination division.

**Access:** Head of Division of the destination division or Admin; `ticket.assign_member`.

**Input:** `{ "assigneeId": uuid }`.

**Behavior:** guard status Acknowledged or In Progress; assignee active, role Agent, same division (AC-13.01); set assignee; status In Progress; notify assignee and creator; audit `ticket.assigned` and `ticket.status_changed`; emit event.

**Output:** `200` Ticket DTO.

**Errors:** `INVALID_TRANSITION`, `VALIDATION_ERROR`, `FORBIDDEN`, `NOT_FOUND`.

**Traceability:** US-13; AC-13.01, AC-13.02.

## 6.7a `GET /api/v1/tickets/:id/assignees`

**Purpose:** list active Agents eligible to be assigned to the ticket.

**Access:** `ticket.assign_member`; Head of Division of the destination division or Admin (same rule as 6.7).

**Input:** none.

**Behavior:**

1. Authorize `ticket.assign_member` (`403 FORBIDDEN` when missing).
2. Load the ticket under row scope (`404 NOT_FOUND` when outside scope).
3. Reject actors who are neither the destination Head of Division nor Admin (`403 FORBIDDEN`). A Head of another division who created the ticket receives `403`; a Head of another division to whom it is invisible receives `404`.
4. Select up to `100` (`TICKET_ASSIGNEE_OPTIONS_MAX`) active users with role `Agent` in the ticket's destination division (not deleted), ordered deterministically by `name ASC, id ASC`, using the same predicate as `POST /api/v1/tickets/:id/assign`. No status predicate is applied on the listing itself; the `Acknowledged` / `In Progress` guard remains on `POST /assign`.

**Output:** `200` with `{ data: [{ id, name }] }` ordered by `name ASC, id ASC`, capped at `100` options; empty array when no Agent qualifies. Only `id` and `name` are returned. Product decision: single-division Agent counts in FasTicket stay well below 100, so the assignment dropdown renders the bounded list directly without client pagination; if a division ever exceeds 100 active Agents, this operation and the dropdown will be extended with server-side search/pagination.

**Errors:** `NOT_FOUND`, `FORBIDDEN`.

**Traceability:** US-13; AC-13.01.

## 6.8 `POST /api/v1/tickets/:id/priority`

**Purpose:** set ticket priority.

**Access:** Head of Division of the destination division or Admin; `ticket.set_priority`.

**Input:** `{ "priority": "Low" | "Medium" | "High" | "Urgent" }`.

**Behavior:** reject Done tickets; update priority; audit `ticket.priority_changed`; return DTO. Default remains Medium (AC-12.02).

**Output:** `200` Ticket DTO.

**Errors:** `VALIDATION_ERROR`, `INVALID_TRANSITION`, `FORBIDDEN`, `NOT_FOUND`.

**Traceability:** US-12; AC-12.01, AC-12.02.

## 6.9 `POST /api/v1/tickets/:id/pending`

**Purpose:** pause work with an estimate and reason.

**Access:** assignee, Head of Division of the destination division, or Admin; `ticket.update`.

**Input:**

| Field | Type | Required | Notes |
| --- | --- | --- | --- |
| estimate | integer | yes | Positive |
| range | enum | yes | Hours, Days, Weeks |
| reason | string | yes | 3 to 1,000 characters |

**Behavior:** guard status In Progress; store pending fields and `pending_at`; status Pending; notify creator; audit `ticket.status_changed`; emit event.

**Output:** `200` Ticket DTO.

**Errors:** `INVALID_TRANSITION`, `VALIDATION_ERROR`, `CONFLICT`, `FORBIDDEN`, `NOT_FOUND`.

**Traceability:** US-21; AC-21.01 to AC-21.04 (renumbered), AC-20.03.

## 6.10 `POST /api/v1/tickets/:id/resume`

**Purpose:** resume work from Pending.

**Access:** assignee, Head of Division, or Admin; `ticket.update`.

**Input:** none.

**Behavior:** guard status Pending; status In Progress; keep pending fields for history; audit; emit event.

**Output:** `200` Ticket DTO.

**Errors:** `INVALID_TRANSITION`, `CONFLICT`, `FORBIDDEN`, `NOT_FOUND`.

**Traceability:** US-21; AC-21.04 (renumbered), AC-20.04.

## 6.11 `POST /api/v1/tickets/:id/fixed`

**Purpose:** mark work complete.

**Access:** assignee, Head of Division, or Admin; `ticket.update`.

**Input:** none.

**Behavior:** guard status In Progress; disabled when Pending (AC-21.02); set `fixed_at`; status Fixed; notify creator; audit; emit event.

**Output:** `200` Ticket DTO.

**Errors:** `INVALID_TRANSITION`, `FORBIDDEN`, `NOT_FOUND`.

**Traceability:** US-22; AC-22.01, AC-22.02 (renumbered), AC-21.01, AC-21.02.

## 6.12 `POST /api/v1/tickets/:id/confirm`

**Purpose:** the creator confirms whether the fix is complete.

**Access:** the ticket creator only; `ticket.read` plus creator check.

**Input:** `{ "completed": boolean }`.

**Behavior:** guard status Fixed. `true` sets status Done and `done_at`; `false` sets status In Progress and clears `fixed_at`. Notify assignee and division lead; audit; emit event.

**Output:** `200` Ticket DTO.

**Errors:** `INVALID_TRANSITION`, `CONFLICT`, `FORBIDDEN`, `NOT_FOUND`.

**Traceability:** US-23; AC-23.01 to AC-23.04 (renumbered), AC-22.03, AC-22.04.

## 6.13 `DELETE /api/v1/tickets/:id`

**Purpose:** archive a ticket.

**Access:** Admin; `ticket.delete`.

**Behavior:** set `deleted_at`; audit `ticket.deleted`; `204`. Comments, attachments, and audit rows remain.

**Output:** `204`.

**Errors:** `NOT_FOUND`, `FORBIDDEN`.

**Traceability:** US-01 to US-05 permission matrix includes ticket Delete; no dedicated ticket-delete AC. `[ASSUMED Q-27]`
## 6.14 Ticket reference options (`GET /api/v1/ticket-options/{categories,divisions,projects}`)

Owner-approved contract recorded in [the audit decision](../decisions/2026-12-15-user-form-ticket-options.md). Paths live under `/api/v1/ticket-options` so they cannot be confused with `/api/v1/tickets/:id`.

| GET operation | Access | Purpose |
| --- | --- | --- |
| `/api/v1/ticket-options/categories` | `ticket.read` OR `ticket.create` | All Tickets Category filter and New Ticket Category |
| `/api/v1/ticket-options/divisions` | `ticket.create` | New Ticket Destination Division |
| `/api/v1/ticket-options/projects` | `ticket.create` | New Ticket optional Project |

**Input (query):** standard integer collection pagination (`page >= 1` default `1`, `pageSize` `1` to `100` default `20`). Unknown query keys or fractional numbers return `422 VALIDATION_ERROR`.

**Behavior:** require an authenticated session, verify the corresponding ticket permission(s), read active non-deleted catalog rows (`deleted_at IS NULL`) through the Organization module public service ordered deterministically by `name ASC, id ASC` for stable page traversal, and return only `{ id, name }` per row with standard collection `meta { page, pageSize, total, totalPages }`. No user, permission, audit, or management-only fields are returned, and no management read permission (`division.read`, `category.read`, `project.read`) is granted or required. Existing `GET /api/v1/divisions`, `GET /api/v1/categories`, and `GET /api/v1/projects` retain their management read authorization.

**Client handling:** the FE loads independent catalogs with dedicated ticket-options query keys, traverses all returned pages, and never falls back to management endpoints. Categories and divisions are required to submit. A failed or pending projects request does not block Create; its select is disabled while unavailable and a failed query omits `projectId`. A `403` displays "Akses daftar `<kategori|divisi tujuan|project>` tiket ditolak."; other failures display "Daftar `<label>` tiket gagal dimuat. Silakan coba lagi.". Project failure also explains "Tiket dapat dibuat tanpa project.". Errors offer manual retry without repeatedly retrying a denied request automatically.

**Output:** `200` with `{ data: [{ id, name }], meta: { page, pageSize, total, totalPages } }`.

**Errors:** `401 UNAUTHENTICATED`, `403 FORBIDDEN`, `422 VALIDATION_ERROR`, and normal service-unavailable behavior on dependency failure.

**Traceability:** US-08, US-09, US-10; AC-08.01, AC-08.04, AC-09.01, AC-10.01; issue #80.
