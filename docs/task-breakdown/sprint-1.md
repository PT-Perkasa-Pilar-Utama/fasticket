# Sprint 1: Full MVP

Stories: US-01 to US-24  
Goal: deliver the complete MVP scope in one 10-day sprint, one BE card and one FE card per US, in the BA document order.

**Capacity:** 10 dev-days per engineer, 30 dev-days total. Planned: BE 45.5d, FE 45.5d. See `_index.md` and decision Q-30.

**Ownership:** one FE owner and one BE owner per US, exactly as the BA User Story sheet. Integration is part of the FE card: the FE owner replaces mocks with the real endpoint and proves the AC; the BE owner ships the contract and its tests.

### Backend

| Card ID | PM Card Title | Task Description | AC | Owner | Est | Docs |
| --- | --- | --- | --- | --- | --- | --- |
| BE-S1-01 | Implement user management API | User list, create, get, update, archive; unique checks, self-delete guard, ticket-link guard, session revocation, audit. | AC-01.01-16 | Mahes | 3d | ../api-specs/03-users.md |
| BE-S1-02 | Implement roles and permission matrix API | Role CRUD, system-role rules, permission list, matrix replacement, session revocation on change, audit. | AC-02.01-12 | Mahes | 3d | ../api-specs/04-roles.md |
| BE-S1-03 | Implement division API | Division CRUD, in-use guard, soft delete, audit. | AC-03.01-10 | Mahes | 1d | ../api-specs/05-organization.md |
| BE-S1-04 | Implement project API | Project CRUD, start/end date validation, active-ticket delete guard, soft delete, audit. | AC-04.01-12 | Mahes | 1d | ../api-specs/05-organization.md |
| BE-S1-05 | Implement category API | Category CRUD, active-ticket delete guard, soft delete, audit. | AC-05.01-10 | Mahes | 1d | ../api-specs/05-organization.md |
| BE-S1-06 | Implement registration | Register with division, default User role, Argon2id, duplicate username/email, audit. | AC-06.01-06 | Mahes | 1d | ../api-specs/02-authentication.md |
| BE-S1-07 | Implement login and session | Login, session issue, sliding expiry, cookie, rate limit, generic errors, audit. | AC-07.01-04 | Mahes | 2d | ../api-specs/02-authentication.md |
| BE-S1-08 | Implement ticket creation | Ticket schema, daily code counter, transaction, multipart attachments, destination notification, audit. | AC-08.01-09 | Mahes | 4d | ../api-specs/06-tickets.md |
| BE-S1-09 | Implement ticket list and row scope | Scoped list, pagination 6, status/category/division/priority filters, empty state. | AC-09.01-07 | Mahes | 3d | ../api-specs/06-tickets.md |
| BE-S1-10 | Implement ticket filter and sort | Search, status, category, priority, sort, order, query validation. | AC-10.01-05 | Mahes | 1d | ../api-specs/06-tickets.md |
| BE-S1-11 | Implement ticket detail and acknowledge | Scoped detail, attachment metadata, comments count, Open to Acknowledged transition, audit. | AC-11.01-04, AC-11.10 | Mahes | 2d | ../api-specs/06-tickets.md |
| BE-S1-12 | Implement priority action | Head of Division or Admin sets Low/Medium/High/Urgent; reject Done; audit. | AC-12.01-02 | Mahes | 1d | ../api-specs/06-tickets.md |
| BE-S1-13 | Implement assignment action | Head of Division or Admin assigns an Agent in the destination division; status In Progress; notifications; audit. | AC-13.01-02 | Mahes | 1d | ../api-specs/06-tickets.md |
| BE-S1-14 | Implement notifications | Insert notifications for created, assigned, pending, fixed, done; list, unread count, read state. | AC-14.01-02 | Mahes | 2d | ../api-specs/09-notifications.md |
| BE-S1-15 | Implement dashboard aggregates | Scoped totals by status and division, recent 10 tickets. | AC-15.01-04 | Mahes | 2d | ../api-specs/11-reporting.md |
| BE-S1-16 | Implement ticket-code monitoring | Exact code lookup with row scope and the generic not-found message. | AC-16.01-05 | Mahes | 1d | ../api-specs/06-tickets.md |
| BE-S1-17 | Implement logout and revocation | Logout clears the cookie and deletes the session; idempotent; audit. | AC-17.01 | Mahes | 0.5d | ../api-specs/02-authentication.md |
| BE-S1-18 | Implement audit trail | Append-only audit service, event wiring for auth/ticket/role/master data, Admin query, 24-month cleanup. | AC-18.01-04 | Mahes | 3d | ../api-specs/10-audit.md |
| BE-S1-19 | Implement workflow engine | Workflow CRUD, activation, ordered evaluation, conditions, assign/notify actions, execution log, dry run, no recursion. | AC-19.01-12 | Mahes | 4d | ../api-specs/08-workflows.md |
| BE-S1-20 | Implement comments | Append-only comments on a visible ticket, audit; no edit or delete. | AC-20.01-02 | Mahes | 2d | ../api-specs/07-ticket-activity.md |
| BE-S1-21 | Implement pending and resume | Pending with estimate/range/reason, resume, state guards, notifications, audit. | AC-21.01-04 | Mahes | 2d | ../api-specs/06-tickets.md |
| BE-S1-22 | Implement fixed action | In Progress to Fixed, block when Pending, notify creator, audit. | AC-22.01-02 | Mahes | 1d | ../api-specs/06-tickets.md |
| BE-S1-23 | Implement completion confirmation | Creator confirms Yes/No; Fixed to Done or In Progress; notify assignee and division lead; audit. | AC-23.01-04 | Mahes | 1d | ../api-specs/06-tickets.md |
| BE-S1-24 | Implement password reset | Forgot and reset endpoints, single-use 30-minute token, anti-enumeration, SMTP/Mailpit, session revocation, audit. | AC-24.01-11 | Mahes | 3d | ../api-specs/02-authentication.md |

### Frontend

| Card ID | PM Card Title | Task Description | AC | Owner | Est | Docs |
| --- | --- | --- | --- | --- | --- | --- |
| FE-S1-00 | Build app shell and session guard (foundation) | Add the header/sidebar layout, router shell, session context, protected-route wrapper, Eden client wiring, 401 redirect, logout control, and loading/empty shell. This card is the base for every FE screen. | AC-07.01-04, AC-17.01 | Darrel | 2d | ../api-specs/02-authentication.md |
| FE-S1-01 | Build user management screen | User table, add/edit/delete modals, duplicate and required errors, disabled self-delete; wire to BE-S1-01. | AC-01.01-16 | Darrel | 3d | ../api-specs/03-users.md |
| FE-S1-02 | Build roles and permission matrix | Role cards, create/edit/delete modals, permission checkboxes by module; wire to BE-S1-02. | AC-02.01-12 | Darrel | 4d | ../api-specs/04-roles.md |
| FE-S1-03 | Build division screen | Division table and modals, in-use error; wire to BE-S1-03. | AC-03.01-10 | Azis | 1d | ../api-specs/05-organization.md |
| FE-S1-04 | Build project screen | Project table and modals, date-range validation, delete guard; wire to BE-S1-04. | AC-04.01-12 | Darrel | 1.5d | ../api-specs/05-organization.md |
| FE-S1-05 | Build category screen | Category table and modals, delete guard; wire to BE-S1-05. | AC-05.01-10 | Azis | 1d | ../api-specs/05-organization.md |
| FE-S1-06 | Build registration page | Registration form with division select, validation, duplicate errors; wire to BE-S1-06. | AC-06.01-06 | Azis | 1.5d | ../api-specs/02-authentication.md |
| FE-S1-07 | Build login page and session guard | Login form, session context, protected routes, error handling; wire to BE-S1-07. | AC-07.01-04 | Azis | 1.5d | ../api-specs/02-authentication.md |
| FE-S1-08 | Build ticket creation | New-ticket form, category/project/division selects, multi-file validation, code copy modal; wire to BE-S1-08. | AC-08.01-09 | Darrel | 4d | ../api-specs/06-tickets.md |
| FE-S1-09 | Build ticket list | Scoped list, six-row pagination, empty state, row actions; wire to BE-S1-09. | AC-09.01-07 | Azis | 3d | ../api-specs/06-tickets.md |
| FE-S1-10 | Build ticket filters | Filter section, search, status, category, sort/order, apply/reset; wire to BE-S1-10. | AC-10.01-05 | Azis | 0.5d | ../api-specs/06-tickets.md |
| FE-S1-11 | Build ticket detail | Detail fields, attachment list/download, role-specific actions, acknowledge on open; wire to BE-S1-11. | AC-11.01-04, AC-11.10 | Darrel | 3d | ../api-specs/06-tickets.md |
| FE-S1-12 | Build priority control | Priority dropdown and setup action for Head of Division; wire to BE-S1-12. | AC-12.01-02 | Darrel | 0.5d | ../api-specs/06-tickets.md |
| FE-S1-13 | Build assignment control | Agent dropdown filtered by destination division and assign action; wire to BE-S1-13. | AC-13.01-02 | Azis | 1d | ../api-specs/06-tickets.md |
| FE-S1-14 | Build notification panel | Header badge, list, unread count, read-all, 30-second polling; wire to BE-S1-14. | AC-14.01-02 | Darrel | 2d | ../api-specs/09-notifications.md |
| FE-S1-15 | Build dashboard | Summary cards, status/division breakdowns, recent 10 tickets; wire to BE-S1-15. | AC-15.01-04 | Darrel | 3d | ../api-specs/11-reporting.md |
| FE-S1-16 | Build ticket-code search | Floating search bar, modal, code lookup, not-found and no-access messages; wire to BE-S1-16. | AC-16.01-05 | Darrel | 1.5d | ../api-specs/06-tickets.md |
| FE-S1-17 | Build logout action | Logout control, session clear, redirect to login; wire to BE-S1-17. | AC-17.01 | Azis | 0.5d | ../api-specs/02-authentication.md |
| FE-S1-18 | Build audit screen | Audit table, date and actor filters, pagination; wire to BE-S1-18. | AC-18.01-04 | Azis | 2d | ../api-specs/10-audit.md |
| FE-S1-19 | Build workflow screens | Workflow cards, create/edit modal with trigger, conditions, actions, test modal; wire to BE-S1-19. | AC-19.01-12 | Azis | 4d | ../api-specs/08-workflows.md |
| FE-S1-20 | Build comments | Comment list and submit form on ticket detail; wire to BE-S1-20. | AC-20.01-02 | Darrel | 2d | ../api-specs/07-ticket-activity.md |
| FE-S1-21 | Build pending and resume UI | Pending modal with estimate/range/reason, resume action, disabled states; wire to BE-S1-21. | AC-21.01-04 | Azis | 1.5d | ../api-specs/06-tickets.md |
| FE-S1-22 | Build fixed action | Fixed button with pending guard and confirmation; wire to BE-S1-22. | AC-22.01-02 | Darrel | 0.5d | ../api-specs/06-tickets.md |
| FE-S1-23 | Build completion confirmation | Done button for creator, Yes/No modal, status handling; wire to BE-S1-23. | AC-23.01-04 | Darrel | 1d | ../api-specs/06-tickets.md |
| FE-S1-24 | Build password reset pages | Forgot and reset pages, validation, invalid/expired token states; wire to BE-S1-24. | AC-24.01-11 | Azis | 2d | ../api-specs/02-authentication.md |