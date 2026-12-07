# API Specifications — FasTicket

**Version:** 0.1  
**Date:** 2026-12-07  
**Author:** Tech Lead  
**Status:** Draft for review  
**Phase:** Spec

Base URL: `/api/v1`. Authentication uses the `ft_session` cookie. Health endpoints are outside the base path. The contract is REST; the client is Eden Treaty with `credentials: "include"`.

## Operation Status Tracker

Legend: `OK` implemented and tested, `WIP` in progress, `TODO` not started, `SCAFFOLD` stub returning a mock.

### Authentication

| Operation | Status |
| --- | --- |
| POST /api/v1/auth/register | TODO |
| POST /api/v1/auth/login | TODO |
| POST /api/v1/auth/logout | TODO |
| GET /api/v1/auth/me | TODO |
| POST /api/v1/auth/forgot-password | TODO |
| POST /api/v1/auth/reset-password | TODO |

### Users

| Operation | Status |
| --- | --- |
| GET /api/v1/users | TODO |
| POST /api/v1/users | TODO |
| GET /api/v1/users/:id | TODO |
| PATCH /api/v1/users/:id | TODO |
| DELETE /api/v1/users/:id | TODO |

### Roles

| Operation | Status |
| --- | --- |
| GET /api/v1/roles | TODO |
| POST /api/v1/roles | TODO |
| GET /api/v1/roles/:id | TODO |
| PATCH /api/v1/roles/:id | TODO |
| DELETE /api/v1/roles/:id | TODO |
| PUT /api/v1/roles/:id/permissions | TODO |
| GET /api/v1/permissions | TODO |

### Organization

| Operation | Status |
| --- | --- |
| GET, POST /api/v1/divisions | TODO |
| PATCH, DELETE /api/v1/divisions/:id | TODO |
| GET, POST /api/v1/projects | TODO |
| PATCH, DELETE /api/v1/projects/:id | TODO |
| GET, POST /api/v1/categories | TODO |
| PATCH, DELETE /api/v1/categories/:id | TODO |

### Tickets

| Operation | Status |
| --- | --- |
| POST /api/v1/tickets | TODO |
| GET /api/v1/tickets | TODO |
| GET /api/v1/tickets/:id | TODO |
| GET /api/v1/tickets/by-code/:code | TODO |
| POST /api/v1/tickets/:id/acknowledge | TODO |
| POST /api/v1/tickets/:id/assign | TODO |
| POST /api/v1/tickets/:id/priority | TODO |
| POST /api/v1/tickets/:id/pending | TODO |
| POST /api/v1/tickets/:id/resume | TODO |
| POST /api/v1/tickets/:id/fixed | TODO |
| POST /api/v1/tickets/:id/confirm | TODO |
| DELETE /api/v1/tickets/:id | TODO |

### Ticket Activity

| Operation | Status |
| --- | --- |
| GET /api/v1/tickets/:id/comments | TODO |
| POST /api/v1/tickets/:id/comments | TODO |
| POST /api/v1/tickets/:id/attachments | TODO |
| GET /api/v1/attachments/:id | TODO |

### Workflows

| Operation | Status |
| --- | --- |
| GET, POST /api/v1/workflows | TODO |
| GET, PATCH, DELETE /api/v1/workflows/:id | TODO |
| POST /api/v1/workflows/:id/activate | TODO |
| POST /api/v1/workflows/:id/simulate | TODO |

### Notifications

| Operation | Status |
| --- | --- |
| GET /api/v1/notifications | TODO |
| GET /api/v1/notifications/unread-count | TODO |
| POST /api/v1/notifications/read-all | TODO |
| POST /api/v1/notifications/:id/read | TODO |

### Audit and Reporting

| Operation | Status |
| --- | --- |
| GET /api/v1/audit | TODO |
| GET /api/v1/dashboard | TODO |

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
| [08-workflows.md](08-workflows.md) | Workflow CRUD, activation, simulation |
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
| `[ASSUMED Q-27]` | Ticket deletion has a permission key but no dedicated AC |
| `[ASSUMED Q-28]` | Audit and reporting have no permission keys in the BA matrix; Admin-only and authenticated-scope policies are recorded here |