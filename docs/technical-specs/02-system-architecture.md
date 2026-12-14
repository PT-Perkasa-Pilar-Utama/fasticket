# 02 — System Architecture

**Version:** 0.1  
**Date:** 2026-12-07  
**Author:** Tech Lead  
**Status:** Draft for review  
**Phase:** Spec

## 2.1 Style

A **modular monolith**: one Elysia application on Bun, one PostgreSQL database, eight reserved domain module names, and one deployable container. Modules are folders with a public service surface, not separate services. Workflow is out of scope for the MVP by `../decisions/2026-12-14-us19-workflow-out-of-scope.md`; seven modules are delivered.

## 2.2 Why This Shape

- Three developers cannot operate a fleet of services, queues, and distributed traces.
- The BA describes one internal helpdesk with one ticket lifecycle, not independently scaling products.
- The domain still has clean bounded areas (identity, users and roles, organization, tickets, workflow, notifications, audit, reporting), so the monolith stays modular instead of layered by technical concern.
- One database keeps ticket, comment, notification, workflow, and audit writes transactional, which the acceptance criteria need.

## 2.3 Component Diagram

~~~mermaid
flowchart LR
  Browser[SolidJS SPA] -->|HTTPS, single domain| Nginx[Nginx]
  Nginx -->|/ static| Static[web/dist]
  Nginx -->|/api| API[Elysia API]
  Nginx -->|/healthz /readyz| API
  API --> DB[(PostgreSQL 17)]
  API --> SMTP[Company SMTP]
  API --> Files[(Attachment volume)]
  API -->|domain events| Bus[In-process event bus]
  Bus --> Notifications[Notifications module]
  Bus --> Audit[Audit module]
  Bus --> Workflow[Workflow engine]
  Workflow --> Tickets[Tickets service]
~~~

## 2.4 Request Lifecycle

~~~mermaid
sequenceDiagram
  participant B as Browser
  participant N as Nginx
  participant A as Elysia
  participant G as Permission guard
  participant S as Module service
  participant D as PostgreSQL
  B->>N: GET /api/tickets?status=Open
  N->>A: proxy with X-Real-IP, X-Forwarded-For
  A->>A: resolve session from HttpOnly cookie
  A->>G: requirePermission("ticket", "read")
  G->>D: load role permissions
  G-->>A: allowed or 403
  A->>S: listTickets(actor, filters)
  S->>D: SELECT with row-scope predicate and pagination
  D-->>S: rows
  S-->>A: page result
  A-->>N: 200 JSON
  N-->>B: JSON
~~~

## 2.5 Deployment Graph

~~~mermaid
flowchart TB
  Internet[Internal network] --> Proxy[Nginx :80/:443]
  Proxy --> Web[/srv/web static/]
  Proxy --> API[api:3000]
  API --> DB[(db:5432)]
  API --> Volume[(uploads volume)]
  API --> SMTP[SMTP relay]
  Backup[cron: pg_dump + restic] --> DB
  Backup --> Volume
  Backup --> Offsite[(S3-compatible off-box storage)]
~~~

One VPS runs three compose services: `proxy`, `api`, `db`. Only Nginx publishes ports. The API and database are reachable only on the compose network.

## 2.6 Module Boundary Map

| Module | Owns | Calls | Called by |
| --- | --- | --- | --- |
| Identity & Access | users, sessions, password reset tokens, credential checks | Users & Roles (role and division lookup), Audit | all authenticated modules via guard |
| Users & Roles | roles, permissions, role_permissions, user profile writes | Identity (revoke sessions), Audit | Identity, Tickets (assignee lookup), Organization |
| Organization | divisions, projects, categories | Audit | Tickets, Reporting, Users & Roles |
| Tickets | tickets, comments, attachments, ticket code counters | Workflow, Notifications, Audit, Organization | Reporting, Workflow |
| Workflow | workflows, workflow executions | Tickets (assign), Notifications, Audit | Tickets |
| Notifications | notifications | none | Tickets, Workflow |
| Audit | audit_logs | none | all modules |
| Reporting | none (reads through module services) | Tickets, Organization | UI |

## 2.7 Cross-Module Rules

1. A module owns its tables. No module imports another module's repository or writes another module's tables.
2. Cross-module reads go through the owner's public service function, never through a raw query.
3. Cross-module side effects use in-process domain events (`ticket.created`, `ticket.status_changed`, `ticket.comment_added`, `ticket.assigned`, `auth.*`, `role.permissions_changed`).
4. Shared code in `packages/shared` is framework-free: constants, TypeBox schemas, and types only.
5. The permission guard and the row-scope helper are the only authorization entry points. Services never trust an ID from the client.

## 2.8 Failure Modes

| Failure | Behavior |
| --- | --- |
| Database unreachable | `/readyz` returns 503; API returns 503 for data routes; `/healthz` stays 200 |
| SMTP unreachable | Reset request still returns the generic response; failure is audited; no retry queue |
| Attachment volume full | Upload rejected before writing metadata; `/readyz` reports storage pressure |
| Workflow action fails | Execution logged, remaining workflows continue, ticket transition persists |
| Nginx down | Whole application unavailable; systemd or Docker restart policy applies |
| Single VPS lost | Restore database and attachments from off-box backup; RTO 4 hours |
