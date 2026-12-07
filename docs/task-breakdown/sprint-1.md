# Sprint 1: Full MVP

Stories: US-01 to US-24  
Goal: deliver the complete MVP scope in one 10-day sprint, accepting spillover where capacity is exceeded.

**Capacity:** 10 dev-days per engineer, 30 dev-days total. Planned: BE 45d, FE 45d. See `_index.md` and decision Q-30.

### Backend

| Card ID | PM Card Title | Task Description | AC | Owner | Est | Docs |
| --- | --- | --- | --- | --- | --- | --- |
| BE-S1-01 | Build identity schema and session service | Add user credential access, sessions table wiring, SHA-256 token hashing, sliding expiry, and revocation helpers. No HTTP routes yet. | AC-06.01-06, AC-07.01-04 | BE1 | 2d | ../technical-specs/09-auth.md |
| BE-S1-02 | Implement register, login, logout, and me | Add the four auth endpoints with Argon2id, cookie issuing, generic errors, rate limits, and audit events. | AC-06.01-06, AC-07.01-04, AC-17.01 | BE1 | 3d | ../api-specs/02-authentication.md |
| BE-S1-03 | Implement password reset with SMTP | Add forgot and reset endpoints, single-use 30-minute tokens, anti-enumeration response, Mailpit in dev, and Nodemailer SMTP in production. | AC-24.01-11 | BE1 | 2d | ../api-specs/02-authentication.md |
| BE-S1-04 | Add permission guard, row scope, rate limit, CSRF | Implement the two-layer authorization helper, Origin check, CORS allowlist, and in-memory rate limiter used by all routes. | AC-07.03-04, AC-09.01-07, AC-11.01-04, AC-11.10, AC-16.01-05 | BE1 | 3d | ../technical-specs/07-security.md |
| BE-S1-05 | Implement users API and delete guards | Add list, create, get, update, archive with duplicate checks, self-delete block, ticket-link block, and session revocation. | AC-01.01-16 | BE1 | 3d | ../api-specs/03-users.md |
| BE-S1-06 | Implement roles API and permission matrix | Add role CRUD, system-role rules, permission list, matrix replacement, and session revocation on permission change. | AC-02.01-12 | BE1 | 3d | ../api-specs/04-roles.md |
| BE-S1-07 | Implement organization API | Add division, project, and category CRUD with soft delete, date validation, and in-use guards. | AC-03.01-10, AC-04.01-12, AC-05.01-10 | BE1 | 3d | ../api-specs/05-organization.md |
| BE-S1-08 | Implement ticket create and code generator | Add ticket schema, daily counter, transaction-safe code generation, multipart validation, and creation notification. | AC-08.01-09 | BE1 | 3d | ../api-specs/06-tickets.md |
| BE-S1-09 | Implement ticket list, detail, and code lookup | Add scoped list with filters, detail, by-code lookup, pagination, and empty-state behavior. | AC-09.01-07, AC-10.01-05, AC-11.01-04, AC-11.10, AC-16.01-05 | BE1 | 3d | ../api-specs/06-tickets.md |
| BE-S1-10 | Implement acknowledge, assign, and priority | Add the three guarded actions with division checks, notifications, audit, and state transitions. | AC-11.04, AC-12.01-02, AC-13.01-02 | BE1 | 2d | ../api-specs/06-tickets.md |
| BE-S1-11 | Implement pending, resume, fixed, and confirm | Add the four guarded actions with the state machine, creator-only confirmation, notifications, and audit. | AC-21.01-04, AC-22.01-02, AC-23.01-04 | BE1 | 2d | ../api-specs/06-tickets.md |
| BE-S1-12 | Implement comments and attachments | Add append-only comments, upload validation, local storage adapter, scoped download, and cleanup on failed insert. | AC-08.05, AC-08.08-09, AC-11.02, AC-11.10, AC-20.01-02 | BE1 | 3d | ../api-specs/07-ticket-activity.md |
| BE-S1-13 | Implement workflow engine, CRUD, and simulation | Add workflow schema, ordered evaluation, conditions, actions, execution log, no recursion, and dry-run simulation. | AC-19.01-12 | BE1 | 4d | ../technical-specs/12-workflow-engine.md |
| BE-S1-14 | Wire notifications and audit to domain events | Add notification inserts for created, assigned, pending, fixed, and done, plus audit rows for auth, roles, master data, and tickets. | AC-14.01-02, AC-18.01-04 | BE1 | 2d | ../api-specs/09-notifications.md |
| BE-S1-15 | Implement audit query and retention job | Add the Admin audit query with filters and the monthly 24-month cleanup job. | AC-18.01-04 | BE1 | 2d | ../api-specs/10-audit.md |
| BE-S1-16 | Implement dashboard aggregates | Add scoped totals by status and division plus the 10 newest tickets. | AC-15.01-04 | BE1 | 2d | ../api-specs/11-reporting.md |
| BE-S1-17 | Wire auth and guard to the frontend | Replace FE mocks with the real session, login, logout, and 401/403 handling. Depends on BE-S1-02, BE-S1-04, FE-S1-01; BE lands last, so BE owns wiring. | AC-07.01-04, AC-17.01 | BE1 | 1d | ../api-specs/01-conventions.md |
| BE-S1-18 | Wire ticket lifecycle to the frontend | Replace FE mock transitions with the real action endpoints and error envelope. Depends on BE-S1-10, BE-S1-11, FE-S1-08; BE lands last. | AC-11.04, AC-12.01-02, AC-13.01-02, AC-21.01-04, AC-22.01-02, AC-23.01-04 | BE1 | 1d | ../api-specs/06-tickets.md |
| BE-S1-19 | Wire workflow and notifications to the frontend | Connect the workflow screens and notification polling to live endpoints. Depends on BE-S1-13, BE-S1-14, FE-S1-09, FE-S1-10; BE lands last. | AC-14.01-02, AC-19.01-12 | BE1 | 1d | ../api-specs/09-notifications.md |

### Frontend

| Card ID | PM Card Title | Task Description | AC | Owner | Est | Docs |
| --- | --- | --- | --- | --- | --- | --- |
| FE-S1-01 | Build app shell, auth pages, and session guard | Add login, register, forgot, reset screens, session context, protected routes, and logout. | AC-06.01-06, AC-07.01-04, AC-17.01 | FE1 | 3d | ../api-specs/02-authentication.md |
| FE-S1-02 | Build users screen and modals | Add the user table, add/edit/delete modals, duplicate and required-field errors, and self-delete disabled row. | AC-01.01-16 | FE1 | 3d | ../api-specs/03-users.md |
| FE-S1-03 | Build roles screen and permission matrix | Add role cards, create/edit modals, destructive confirmations, and the checkbox matrix grouped by module. | AC-02.01-12 | FE2 | 4d | ../api-specs/04-roles.md |
| FE-S1-04 | Build organization screens | Add division, project, and category tables and modals with date-range validation and in-use errors. | AC-03.01-10, AC-04.01-12, AC-05.01-10 | FE2 | 3d | ../api-specs/05-organization.md |
| FE-S1-05 | Build ticket create form and code modal | Add the new-ticket form, category/project/division selects, multi-file validation, and the code copy modal. | AC-08.01-09 | FE1 | 4d | ../api-specs/06-tickets.md |
| FE-S1-06 | Build ticket list, filters, and pagination | Add the scoped list, filter section, sort/order, six-row pagination, and the empty state. | AC-09.01-07, AC-10.01-05 | FE1 | 3d | ../api-specs/06-tickets.md |
| FE-S1-07 | Build ticket detail, comments, and attachments | Add detail fields, comment form, attachment list and download, and role-specific actions. | AC-11.01-04, AC-11.10, AC-20.01-02 | FE2 | 3d | ../api-specs/07-ticket-activity.md |
| FE-S1-08 | Build ticket transition actions | Add acknowledge, assign, priority, pending, resume, fixed, and confirm controls with disabled states and confirmation modal. | AC-12.01-02, AC-13.01-02, AC-21.01-04, AC-22.01-02, AC-23.01-04 | FE2 | 3d | ../api-specs/06-tickets.md |
| FE-S1-09 | Build notification panel and polling | Add the header badge, notification list, read-all on open, and 30-second TanStack Query polling. | AC-14.01-02 | FE2 | 2d | ../api-specs/09-notifications.md |
| FE-S1-10 | Build workflow screens and simulation | Add workflow cards, create/edit modal with trigger, conditions, actions, and the test modal. | AC-19.01-12 | FE2 | 4d | ../api-specs/08-workflows.md |
| FE-S1-11 | Build dashboard and code search | Add summary cards, status and division breakdowns, recent tickets, and the floating code search modal. | AC-15.01-04, AC-16.01-05 | FE1 | 3d | ../api-specs/11-reporting.md |
| FE-S1-12 | Build audit screen and filters | Add the audit table, date and actor filters, and pagination. | AC-18.01-04 | FE2 | 2d | ../api-specs/10-audit.md |
| FE-S1-13 | Build shared form adapter and error mapping | Add the TypeBox to TanStack Form adapter, cross-field and file validators, and server error to field mapping. | AC-01.15-16, AC-04.11, AC-08.07, AC-24.10-11 | FE1 | 3d | ../technical-specs/05-module-definitions.md |
| FE-S1-14 | Wire master data and ticket screens | Connect users, roles, organization, ticket create, list, and detail to live endpoints. Depends on BE-S1-05 to BE-S1-09 and FE-S1-02 to FE-S1-07; FE lands last. | AC-01.01-16, AC-08.01-09 | FE1 | 1d | ../api-specs/01-conventions.md |
| FE-S1-15 | Wire dashboard and audit | Connect dashboard and audit screens to live endpoints with scope-aware empty states. Depends on BE-S1-15, BE-S1-16, FE-S1-11, FE-S1-12. | AC-15.01-04, AC-18.01-04 | FE2 | 1d | ../api-specs/01-conventions.md |
| FE-S1-16 | Add Playwright setup and smoke flows | Add the e2e harness and flows for login, ticket create, and ticket transition, including a permission failure path. | AC-07.01-04, AC-08.01-09, AC-11.01-04, AC-11.10 | FE1 | 3d | ../technical-specs/04-tech-stack.md |