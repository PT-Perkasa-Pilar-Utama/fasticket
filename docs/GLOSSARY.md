# Glossary — FasTicket

**Version:** 1.0  
**Date:** 2026-12-07  
**Author:** Tech Lead  
**Status:** Active  
**Phase:** Spec

Domain terms used across the BA, specs, API contracts, code, and UI. UI labels stay in Indonesian as written in the source document; code identifiers, database names, and commit text are English.

## 1. Product and Process Terms

| Term (UI label) | Meaning | Code / Location |
| --- | --- | --- |
| BA | Business Analysis document for PRD-009, written by Fahrudin | `docs/business/Doc_BA_Ticketing_Support_System.xlsx` (local-only, gitignored) |
| PRD | Product Requirement Document; this project is **PRD-009** | `docs/business/` |
| US (User Story) | One user-facing requirement; the canonical set has 24 stories | `docs/business/user-story.md` |
| AC (Acceptance Criteria) | One testable condition; the canonical set has 151 criteria | `docs/business/acceptance-criteria.md` |
| DoD (Definition of Done) | The per-card completion gate | `docs/task-breakdown/team-and-process.md` |
| Source doc | The designated BA workbook and its derived documents | `CLAUDE.md`, `docs/decisions/2026-12-07-gate-01-source-doc.md` |
| Operation tracker | The status table for API operations (`OK`, `SCAFFOLD`, `TODO`) | `docs/api-specs/_index.md` |
| `[ASSUMED Q-NN]` | A visible assumption that needs a decision | `docs/decisions/` |
| `[COPY-TBD Q-NN]` | UI copy not yet decided; never invent it | `docs/business/` |
| Finding `F-NN` | A defect or gap in the BA document | `docs/business/BA_FINDINGS.md` |
| `SEC-NN` | A security control in the technical spec | `docs/technical-specs/07-security.md` |

## 2. Roles

| Term (UI label) | Meaning | Code |
| --- | --- | --- |
| Admin | Manages users, roles, divisions, projects, categories, workflows, audit, and all tickets | Role `Admin` |
| User | Default role for self-registration; creates tickets and confirms completion | Role `User` |
| Agent | Works assigned tickets, comments, sets Pending, marks Fixed | Role `Agent` |
| Head of Division | Acknowledges, prioritizes, assigns, comments, sets Pending or Fixed for their division | Role `Head of Division` |
| Pembuat Tiket (Requester) | The User, Agent, or Head of Division who created the ticket | `tickets.created_by_id` |
| Agent Divisi Tujuan | An Agent in the destination division; the only valid assignee | `users.division_id` + role Agent |
| Destination Division Lead | The Head of Division of the destination division | Derived from `destination_division_id` |

## 3. Ticket Domain

| Term (UI label) | Meaning | Code / DB |
| --- | --- | --- |
| Tiket (Ticket) | One support request tracked through its lifecycle | `tickets` |
| Kode Tiket (Ticket Code) | Daily code in the form `TKT-YYYYMMDD-NNNN` | `tickets.ticket_code` |
| Judul (Title) | Short ticket summary | `tickets.title` |
| Deskripsi (Description) | Full request text | `tickets.description` |
| Kategori (Category) | Classification of the request | `tickets.category_id` |
| Project | Optional project the ticket belongs to | `tickets.project_id` |
| Divisi Tujuan (Destination Division) | Division that must handle the ticket | `tickets.destination_division_id` |
| Lampiran (Attachment) | JPG/JPEG/PNG file, combined maximum 10 MB per ticket | `ticket_attachments` |
| Komentar (Comment) | Append-only discussion entry | `ticket_comments` |
| Prioritas (Priority) | Low, Medium, High, or Urgent; default Medium | `tickets.priority` |
| Status | Open, Acknowledged, In Progress, Pending, Fixed, or Done | `tickets.status` |
| Open | Ticket submitted and not yet opened by the destination division | Status `Open` |
| Acknowledged | Destination Head of Division opened the ticket | Status `Acknowledged` |
| In Progress | An Agent has been assigned | Status `In Progress` |
| Pending | Work paused with an estimate, range, and reason | Status `Pending` |
| Fixed | Work is done and waits for the creator's confirmation | Status `Fixed` |
| Done | Creator confirmed the fix; terminal state | Status `Done` |
| Active Ticket | Any ticket whose status is not Done; used by delete guards | `status <> 'Done'` |
| Assign | Head of Division assigns an Agent in the same division | `tickets.assignee_id` |
| Ticket Code Counter | Transactional daily sequence for ticket codes | `ticket_code_counters` |
| Soft Delete | Archive by setting `deleted_at`; history remains | `deleted_at` |
| Row Scope | The rule that limits which rows a role can read | `docs/technical-specs/09-auth.md` |

## 4. Workflow, Notifications, and Audit

> Workflow terms below are retained for a future decision. US-19 Workflow is out of scope by `decisions/2026-12-14-us19-workflow-out-of-scope.md`; no workflow feature is delivered in the MVP.

| Term (UI label) | Meaning | Code / DB |
| --- | --- | --- |
| Workflow | Admin-defined automation triggered by a ticket event | `workflows` |
| Trigger | From status, To status, and Trigger Status that must match | `from_status`, `to_status`, `trigger_status` |
| Condition | Priority and Created Before (hour) filters | `condition_priority`, `condition_created_before_hours` |
| Action | Assign To and/or Send Notification | `assign_to_id`, `send_notification` |
| Execution Order | Ascending order in which matching workflows run | `execution_order` |
| Simulation (Test Workflow) | Dry run that shows matches and actions without writing | `POST /workflows/:id/simulate` |
| Workflow Execution Log | One row per workflow per event | `workflow_executions` |
| Notifikasi (Notification) | In-app notice with an unread badge; polled every 30 seconds | `notifications` |
| Audit Trail / Record Activity | Append-only record of auth, ticket, role, master-data, and workflow events | `audit_logs` |
| Dashboard | Scoped totals by status and division, plus recent tickets | `GET /api/v1/dashboard` |
| Recent Tickets | The 10 newest tickets visible to the actor | Dashboard payload |
| Monitoring Ticket Status | Search a ticket by its code | `GET /api/v1/tickets/by-code/:code` |

## 5. Security and Technical Terms

| Term | Meaning |
| --- | --- |
| Session | Server-side login record; the raw token lives in an HttpOnly cookie |
| Session Token | 32-byte CSPRNG value; only its SHA-256 hash is stored |
| Reset Token | Single-use password-reset token, valid for 30 minutes |
| Argon2id | Password hashing algorithm used through `Bun.password` |
| RBAC | Role-based access control driven by the dynamic permission matrix |
| Permission Key | `module.action`, for example `ticket.assign_member` |
| CSRF | Cross-site request forgery; blocked by SameSite and Origin checks |
| Eden Treaty | Typed client generated from the Elysia app type |
| TypeBox | Schema library shared by the API and frontend validation |
| Envelope | Standard response shape: `{ data, meta? }` or `{ error: { code, message, fields? } }` |
| Mailpit | Local SMTP inbox for password-reset email in development |
| Nginx | Production reverse proxy for one domain and the 15 MB upload limit |
| `dev` | Daily integration branch; cards branch from it and PR into it |
| `main` | Primary/release branch and GitHub default; promoted by the Tech Lead |
| `quality` | CI job that runs Biome lint and format once |
| `shared`, `api`, `web` | The three workspace CI jobs |

## 6. Language Policy

- UI copy and domain terms follow the BA text verbatim in Indonesian.
- Code, identifiers, error codes, commits, and PR text are English.
- Technical specs are English; BA-facing prose may be Indonesian.
- Status values and role names stay English because the BA uses them that way.

## 7. Cross-References

| Topic | Document |
| --- | --- |
| Source and findings | `docs/business/BA_FINDINGS.md` |
| Ticket state machine | `docs/technical-specs/06-data-model.md` section 6.4 |
| Workflow rules | `docs/technical-specs/12-workflow-engine.md` |
| Attachment rules | `docs/technical-specs/14-attachment-storage.md` |
| Audit rules | `docs/technical-specs/15-audit-trail.md` |
| Auth and row scope | `docs/technical-specs/09-auth.md` |
| API conventions | `docs/api-specs/01-conventions.md` |