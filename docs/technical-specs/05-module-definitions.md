# 05 — Module Definitions

**Version:** 0.1  
**Date:** 2026-12-07  
**Author:** Tech Lead  
**Status:** Draft for review  
**Phase:** Spec

Every module owns its tables and exposes a small public surface. The surface includes invariants, error modes, ordering, and configuration, not only function names.

## 5.1 Identity & Access

**Responsibility:** authenticate users, issue and revoke sessions, register accounts, reset passwords.

**Owned entities:** `sessions`, `password_reset_tokens`. Reads user credentials through the Users & Roles service.

**Public surface:**

| Operation | Contract |
| --- | --- |
| `login(username, password, ip, userAgent)` | Returns a session cookie or `401 INVALID_CREDENTIALS`; identical error for unknown user and wrong password; rate limited per IP and username |
| `logout(token)` | Deletes the current session; idempotent |
| `register(input)` | Creates an active User with the default role and chosen division; `409 DUPLICATE_USERNAME` or `409 DUPLICATE_EMAIL`; division must exist and be active |
| `requestPasswordReset(email)` | Always returns `202` with the same message; sends a link only when the email is active and not deleted |
| `resetPassword(token, newPassword)` | Single use, 30 minutes, revokes all sessions of that user; `422 INVALID_OR_EXPIRED_TOKEN` |
| `resolveSession(token)` | Returns `{ userId, roleId, divisionId, permissions }` or `401 UNAUTHENTICATED`; sliding expiry |
| `revokeAllSessions(userId)` | Called on password reset, password change, user deletion, and role change that affects access |

**Invariants:** raw tokens never touch the database or logs; only SHA-256 hashes are stored; cookies are HttpOnly, SameSite=Lax, and Secure in production; session TTL is 7 days and extends when less than 50% remains.

**Errors:** `401 INVALID_CREDENTIALS`, `401 UNAUTHENTICATED`, `403 FORBIDDEN`, `409 DUPLICATE_USERNAME`, `409 DUPLICATE_EMAIL`, `422 INVALID_OR_EXPIRED_TOKEN`, `429 RATE_LIMITED`.

**AC/US:** US-06, US-07, US-17, US-24; AC-06.x, AC-07.x, AC-17.01, AC-24.x.

**Seams:** `Mailer` port (SMTP in production, Mailpit in development, in-memory in tests); `Clock` port for TTL tests; `IdGenerator` for session IDs.

**Why it is deep:** callers ask for a session or a reset; they never see token hashing, sliding expiry, revocation fan-out, or enumeration defenses.

## 5.2 Users & Roles

**Responsibility:** user profiles, roles, the dynamic permission matrix, and role assignment.

**Owned entities:** `users`, `roles`, `permissions`, `role_permissions`.

**Public surface:**

| Operation | Contract |
| --- | --- |
| `getCredentialByUsername(username)` | Identity-only DTO with `id`, `passwordHash`, `isActive`, `deletedAt`, `roleId`, `divisionId`; never returned to HTTP |
| `listUsers(actor, filters)` | Paginated active users; Admin only |
| `createUser(input)` | Unique active username and email; default role User when omitted; password hashed Argon2id |
| `updateUser(id, input)` | Changing role or active flag revokes that user's sessions |
| `deleteUser(id)` | Rejects self-delete and users with created or assigned tickets; soft deletes and revokes sessions |
| `listRoles`, `createRole`, `updateRole`, `deleteRole` | System roles cannot be deleted; a role with users cannot be deleted; name unique among active roles |
| `setRolePermissions(roleId, keys)` | Replaces the role matrix; unknown keys rejected; emits `role.permissions_changed` |
| `permissionsForRole(roleId)` | Used by the guard and the login session payload |

**Invariants:** one role per user; no per-user overrides; permission keys come from `packages/shared`; every mutation is audited.

**Errors:** `409 DUPLICATE_USERNAME`, `409 DUPLICATE_EMAIL`, `409 ROLE_IN_USE`, `422 USER_HAS_TICKETS`, `422 SYSTEM_ROLE`, `403 SELF_DELETE_FORBIDDEN`.

**AC/US:** US-01, US-02; AC-01.x, AC-02.x.

**Why it is deep:** the permission matrix is data, but the invariants around roles, archive, and sessions live behind one service.

## 5.3 Organization

**Responsibility:** divisions, projects, and categories.

**Owned entities:** `divisions`, `projects`, `categories`.

**Public surface:**

| Operation | Contract |
| --- | --- |
| `listDivisions`, `createDivision`, `updateDivision`, `deleteDivision` | Delete rejects divisions with active users; soft delete otherwise |
| `listProjects`, `createProject`, `updateProject`, `deleteProject` | `end_date` optional; must be after `start_date`; delete rejects active tickets; soft delete otherwise |
| `listCategories`, `createCategory`, `updateCategory`, `deleteCategory` | Delete rejects active tickets; soft delete otherwise |
| `getDivision(id)`, `getProject(id)`, `getCategory(id)` | Return active rows only; archived rows are available only to history queries |

**Invariants:** categories are independent of divisions (AC-08.01); active lists exclude `deleted_at`; historical tickets keep their references.

**Errors:** `409 DIVISION_IN_USE`, `409 PROJECT_HAS_ACTIVE_TICKETS`, `409 CATEGORY_HAS_ACTIVE_TICKETS`, `422 INVALID_DATE_RANGE`.

**AC/US:** US-03, US-04, US-05; AC-03.x, AC-04.x, AC-05.x.

## 5.4 Tickets

**Responsibility:** the ticket lifecycle, comments, attachments, priority, assignment, and code generation.

**Owned entities:** `tickets`, `ticket_comments`, `ticket_attachments`, `ticket_code_counters`.

**Public surface:**

| Operation | Contract |
| --- | --- |
| `createTicket(actor, input)` | Requires title, description, category, destination division; optional project and attachments; creates code inside the transaction; status Open, priority Medium |
| `listTickets(actor, filters)` | Applies row scope, filters, sorting, and page size 6 (AC-09.05) |
| `getTicket(actor, id)` | Row scope enforced; opening an Open ticket as destination Head of Division moves it to Acknowledged |
| `assign(actor, ticketId, agentId)` | Head of Division only; Agent must belong to the destination division; status becomes In Progress |
| `setPriority(actor, ticketId, priority)` | Head of Division only; default Medium |
| `addComment(actor, ticketId, body)` | Append-only; row scope enforced |
| `addAttachment(actor, ticketId, file)` | JPG/JPEG/PNG, total 10 MB; MIME sniffed; metadata and storage written together |
| `downloadAttachment(actor, attachmentId)` | Row scope enforced; streamed with `Content-Disposition` |
| `transition(actor, ticketId, action, payload)` | One state machine; rejects illegal moves with `422 INVALID_TRANSITION` |
| `deleteTicket(actor, ticketId)` | Admin only; soft delete |

**Invariants:** every state change goes through `transition`; the ticket code is unique and never reused; comments cannot be edited; attachments are never public; row scope is applied to list, detail, search, dashboard, and download.

**Errors:** `403 FORBIDDEN`, `404 NOT_FOUND`, `409 TICKET_CODE_CONFLICT` (retry once), `422 INVALID_TRANSITION`, `422 ATTACHMENT_TOO_LARGE`, `422 ATTACHMENT_TYPE`, `422 VALIDATION_ERROR`.

**AC/US:** US-08 to US-13 and US-20 to US-23; AC-08.x to AC-13.x, AC-20.x to AC-23.x.

**Events:** `ticket.created`, `ticket.status_changed`, `ticket.assigned`, `ticket.comment_added`.

**Why it is deep:** the state machine, scope rules, code counter, and attachment policy sit behind a handful of operations; routes stay thin.

## 5.5 Workflow (out of scope)

US-19 Workflow is out of scope by `../decisions/2026-12-14-us19-workflow-out-of-scope.md`. This section is retained as the module design record; no workflow endpoint or screen is delivered in the MVP.

**Responsibility:** ordered automation triggered by ticket events, with a dry run and an execution log.

**Owned entities:** `workflows`, `workflow_executions`.

**Public surface:**

| Operation | Contract |
| --- | --- |
| `listWorkflows`, `createWorkflow`, `updateWorkflow`, `deleteWorkflow` | Admin only; soft delete; validation of trigger and conditions |
| `activateWorkflow(id, active)` | Toggles execution without deleting |
| `evaluate(event, ticket)` | Runs all active matches in ascending order; once per event; no recursion |
| `simulate(workflowId, ticketCode, simulatedStatus)` | Dry run; returns match decision and actions; no writes |

**Invariants:** assign last-write-wins; all notifications sent; each execution logged with a workflow name snapshot; one failure does not block the rest.

**Errors:** `422 INVALID_WORKFLOW`, `422 INVALID_TRANSITION` when an action is not allowed.

**AC/US:** US-19 (Workflow); AC-19.x.

**Seams:** `Tickets` service for assignment, `Notifications` service for delivery, `Audit` for execution records.

**Why it is deep:** admins express rules; the engine owns ordering, matching, failures, and logging.

## 5.6 Notifications

**Responsibility:** in-app notifications and unread counts.

**Owned entities:** `notifications`.

**Public surface:**

| Operation | Contract |
| --- | --- |
| `notify(userId, type, title, body, ticketId)` | Inserts one row; called inside the ticket transaction where possible |
| `listForUser(userId, page)` | Newest first, paginated |
| `unreadCount(userId)` | Count of `read_at IS NULL` |
| `markAllRead(userId)` | Called when the notification panel opens |

**Delivery:** TanStack Query polls `GET /api/notifications/unread-count` every 30 seconds and refetches on window focus (`[ASSUMED Q-22]`). No websocket or SSE in MVP.

**Invariants:** a user sees only their own notifications; notifications survive ticket archive; read state is per user.

**AC/US:** US-14; AC-14.x.

## 5.7 Audit

**Responsibility:** append-only activity records for authentication, roles, master data, tickets, and workflow execution.

**Owned entities:** `audit_logs`.

**Public surface:**

| Operation | Contract |
| --- | --- |
| `record(event)` | Inserts one immutable row; best effort inside the business transaction |
| `list(actor, filters)` | Admin only; filters by date range, actor, action, entity |

**Invariants:** no update or delete API; retention 24 months; tokens and passwords never logged; metadata is small JSON.

**AC/US:** US-18; AC-18.x.

## 5.8 Reporting

**Responsibility:** dashboard totals, recent tickets, and ticket-code monitoring.

**Owned entities:** none. Reads through Tickets and Organization services.

**Public surface:**

| Operation | Contract |
| --- | --- |
| `dashboard(actor)` | Totals by status, totals by division, recent 10 tickets, all scoped to the actor |
| `recentTickets(actor, limit)` | Scoped list, newest first |
| `ticketByCode(actor, code)` | Scoped lookup; same access rule as ticket detail |

**Invariants:** no table access; aggregates respect row scope; no unbounded scans.

**AC/US:** US-15, US-16; AC-15.x, AC-16.x.

## 5.9 Operational Endpoints

These routes live in `apps/api/src/app.ts`, not in a domain module.

| Endpoint | Exposure | Contract |
| --- | --- | --- |
| `GET /healthz` | Public through Nginx | `200 {"status":"ok"}` while the process is alive; no dependency checks |
| `GET /readyz` | Public through Nginx | `200` with `{status, checks:{database, storage, smtp}}`; `503` when the database or storage check fails; SMTP is informational |
| `POST /__test/reset-state` | Only registered when `APP_ENV` is `dev`, `test`, or `staging` (UAT) | Header `x-reset-token`; body `{profile:"dev"|"qa"}`; truncates data tables, runs migrations, seeds the profile; returns row counts; the route is absent in production |

The reset route is gated at registration, not by authorization. In production the route does not exist.

## 5.10 Module Ownership Matrix

| Table | Owner |
| --- | --- |
| users, roles, permissions, role_permissions | Users & Roles |
| sessions, password_reset_tokens | Identity & Access |
| divisions, projects, categories | Organization |
| tickets, ticket_comments, ticket_attachments, ticket_code_counters | Tickets |
| workflows, workflow_executions | Workflow |
| notifications | Notifications |
| audit_logs | Audit |

## 5.11 Seams and Adapters

| Seam | Production adapter | Development adapter | Test adapter |
| --- | --- | --- | --- |
| Mailer | Company SMTP via Nodemailer | Mailpit | In-memory recorder |
| AttachmentStore | Local volume under `UPLOAD_DIR` | Local volume | Temporary directory |
| Clock | System clock | System clock | Fixed clock |
| IdGenerator | UUID v4 | UUID v4 | Deterministic sequence |
| EventBus | In-process handlers | In-process handlers | Recording handler |