# API Specifications — FasTicket

**Version:** 0.2
**Date:** 2026-12-14
**Author:** Tech Lead  
**Status:** Active
**Phase:** Release

Base URL: `/api/v1`. Authentication uses the `ft_session` cookie. Health endpoints are outside the base path. The contract is REST; the client is Eden Treaty with `credentials: "include"`.

## Operation Status Tracker

Legend: `OK` implemented and tested, `WIP` in progress, `TODO` not started, `SCAFFOLD` stub returning a mock, `OUT-OF-SCOPE` removed from the MVP by a recorded decision.

Scope: 23 user stories and 139 acceptance criteria. US-19 Workflow is out of scope by `../decisions/2026-12-14-us19-workflow-out-of-scope.md`; ticket delete and post-create attachment upload are implemented by `../decisions/2026-12-14-ticket-delete-and-attachment-upload.md`.

### Authentication

| Operation | Status |
| --- | --- |
| POST /api/v1/auth/register | OK |
| GET /api/v1/auth/divisions | OK |
| POST /api/v1/auth/login | OK |
| POST /api/v1/auth/logout | OK |
| GET /api/v1/auth/me | OK |
| POST /api/v1/auth/forgot-password | OK |
| POST /api/v1/auth/reset-password | OK |

### Users

| Operation | Status |
| --- | --- |
| GET /api/v1/users | OK |
| POST /api/v1/users | OK |
| GET /api/v1/users/:id | OK |
| PATCH /api/v1/users/:id | OK |
| DELETE /api/v1/users/:id | OK |

### Roles

| Operation | Status |
| --- | --- |
| GET /api/v1/roles | OK |
| POST /api/v1/roles | OK |
| GET /api/v1/roles/:id | OK |
| PATCH /api/v1/roles/:id | OK |
| DELETE /api/v1/roles/:id | OK |
| PUT /api/v1/roles/:id/permissions | OK |
| GET /api/v1/permissions | OK |

### Organization

| Operation | Status |
| --- | --- |
| GET, POST /api/v1/divisions | OK |
| PATCH, DELETE /api/v1/divisions/:id | OK |
| GET, POST /api/v1/projects | OK |
| PATCH, DELETE /api/v1/projects/:id | OK |
| GET, POST /api/v1/categories | OK |
| PATCH, DELETE /api/v1/categories/:id | OK |

### Tickets

| Operation | Status |
| --- | --- |
| GET /api/v1/ticket-options/categories | TODO (issue #80; FE contract approved, BE implementation pending) |
| GET /api/v1/ticket-options/divisions | TODO (issue #80; FE contract approved, BE implementation pending) |
| GET /api/v1/ticket-options/projects | TODO (issue #80; FE contract approved, BE implementation pending) |
| POST /api/v1/tickets | OK |
| GET /api/v1/tickets | OK |
| GET /api/v1/tickets/:id | OK |
| GET /api/v1/tickets/by-code/:code | OK |
| POST /api/v1/tickets/:id/acknowledge | OK |
| POST /api/v1/tickets/:id/assign | OK |
| GET /api/v1/tickets/:id/assignees | OK |
| POST /api/v1/tickets/:id/priority | OK |
| POST /api/v1/tickets/:id/pending | OK |
| POST /api/v1/tickets/:id/resume | OK |
| POST /api/v1/tickets/:id/fixed | OK |
| POST /api/v1/tickets/:id/confirm | OK |
| DELETE /api/v1/tickets/:id | OK |

### Ticket Activity

| Operation | Status |
| --- | --- |
| GET /api/v1/tickets/:id/comments | OK |
| POST /api/v1/tickets/:id/comments | OK |
| POST /api/v1/tickets/:id/attachments | OK |
| GET /api/v1/attachments/:id | OK |

### Workflows

| Operation | Status |
| --- | --- |
| GET, POST /api/v1/workflows | OUT-OF-SCOPE |
| GET, PATCH, DELETE /api/v1/workflows/:id | OUT-OF-SCOPE |
| POST /api/v1/workflows/:id/activate | OUT-OF-SCOPE |
| POST /api/v1/workflows/:id/simulate | OUT-OF-SCOPE |

### Notifications

| Operation | Status |
| --- | --- |
| GET /api/v1/notifications | OK |
| GET /api/v1/notifications/unread-count | OK |
| POST /api/v1/notifications/read-all | OK |
| POST /api/v1/notifications/:id/read | OK |

### Audit and Reporting

| Operation | Status |
| --- | --- |
| GET /api/v1/audit | OK |
| GET /api/v1/dashboard | OK |

### System

| Operation | Status |
| --- | --- |
| GET /healthz | OK |
| GET /readyz | OK |
| POST /__test/reset-state | SCAFFOLD |

## Files in This Directory

| File | Contents |
| --- | --- |
| [01-conventions.md](01-conventions.md) | Base path, envelopes, status and error codes, pagination, roles, uploads, soft delete |
| [02-authentication.md](02-authentication.md) | Register, login, logout, me, forgot and reset password |
| [03-users.md](03-users.md) | User CRUD and archive |
| [04-roles.md](04-roles.md) | Role CRUD and permission matrix |
| [05-organization.md](05-organization.md) | Divisions, projects, categories |
| [06-tickets.md](06-tickets.md) | Ticket CRUD, list, code lookup, transitions |
| [07-ticket-activity.md](07-ticket-activity.md) | Comments and attachments |
| [08-workflows.md](08-workflows.md) | Workflow CRUD, activation, simulation (out of scope; retained as a design record) |
| [09-notifications.md](09-notifications.md) | In-app notifications and unread count |
| [10-audit.md](10-audit.md) | Audit query |
| [11-reporting.md](11-reporting.md) | Dashboard aggregates |
| [12-system.md](12-system.md) | Health, readiness, reset-state |

## Companion Documents

| Document | Location |
| --- | --- |
| Technical specifications | `../technical-specs/` |
| Business analysis and findings | `../business/` |
| Decision log | `../decisions/` |
| Glossary | `../GLOSSARY.md` |
| Coding standard | `../coding-standard/` |
| Task breakdown | `../task-breakdown/` |
| Deployment plan | `../DEPLOYMENT_PLAN.md` |
| Onboarding guide | `../ONBOARDING_GUIDE.md` |
| Development scenarios | `../DEVELOPMENT_SCENARIO_GUIDE.md` |
| E2E testing | `../E2E_TESTING.md` |
| Troubleshooting guide | `../TROUBLESHOOTING_GUIDE.md` |

## Known Gaps

| Tag | Gap |
| --- | --- |
| `[ASSUMED Q-22]` | Notification read semantics and 30-second polling |
| `[RESOLVED Q-27]` | Ticket deletion is implemented as an Admin archive operation; it has no dedicated AC. See `../decisions/2026-12-14-ticket-delete-and-attachment-upload.md`. |
| `[ASSUMED Q-28]` | Audit and reporting have no permission keys in the BA matrix; Admin-only and authenticated-scope policies are recorded here |