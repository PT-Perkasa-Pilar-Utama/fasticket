# 01 — Overview

**Version:** 0.1  
**Date:** 2026-12-07  
**Author:** Tech Lead  
**Status:** Draft for review  
**Phase:** Spec

## 1.1 Purpose

FasTicket is the internal Ticketing Support System for PT. Perkasa Pilar Utama (Product ID PRD-009). It replaces ad hoc requests with one ticket lifecycle: a requester submits a ticket to a destination division, the Head of Division acknowledges it, assigns an Agent, the Agent works it through Pending and Fixed, and the requester confirms Done. Roles, permissions, workflow automation, notifications, dashboards, and an audit trail support that lifecycle.

## 1.2 Terminology

Full definitions live in [docs/GLOSSARY.md](../GLOSSARY.md).

UI labels remain in Indonesian, exactly as written in the BA document. Code identifiers, database names, API fields, and commit messages are English.

| Term | Meaning |
| --- | --- |
| Tiket | A support request with a ticket code and a status |
| Pembuat tiket | The User, Agent, or Head of Division who created the ticket |
| Divisi tujuan | The division that must handle the ticket |
| Agent | A member of the destination division who works the ticket |
| Head of Division | The division lead who acknowledges, prioritizes, and assigns |
| Pending | A paused state with an estimate and a reason |
| Fixed | Work is complete and waits for the requester's confirmation |
| Done | The requester confirmed the fix; terminal state |
| Workflow | An Admin-defined automation triggered by a ticket event |

## 1.3 Goals

1. Give every internal request one traceable record with a stable ticket code.
2. Make responsibility explicit through division routing, assignment, and status.
3. Give requesters visibility of progress without asking through chat or email.
4. Give division leads a workload view and Admins an audit trail.
5. Reduce manual routing with ordered, testable workflow automation.

## 1.4 Scope by Module

### Identity & Access

In scope: username and password login, logout, self-registration with division selection, default User role, password reset by email, session persistence across tab close, session revocation.

Out of scope: SSO, social login, multi-factor authentication, email verification.

### Users & Roles

In scope: user CRUD, role CRUD, dynamic permission matrix, role assignment, self-delete prevention, delete rejection when the user owns or is assigned a ticket.

Out of scope: per-user permission overrides; permissions come only from the role.

### Organization

In scope: divisions, projects, categories, archive behavior, delete rejection when live references exist.

Out of scope: division hierarchy, project members, category-to-division mapping (categories are independent, per AC-08.01).

### Tickets

In scope: create, list, filter, detail, comments, attachments, priority, assignment, acknowledgement, pending and resume, fixed, confirmation, soft delete by Admin, ticket-code search.

Out of scope: ticket merge, ticket transfer between divisions, bulk actions, public ticket portal.

### Workflow

In scope: workflow CRUD, activation, ordered execution, conditions, assign and notify actions, dry-run simulation, execution log.

Out of scope: visual builder, arbitrary scripting, scheduled workflows, external webhooks.

### Notifications

In scope: in-app notification list, unread count, read state, notifications produced by ticket and workflow events.

Out of scope: email notifications, push notifications, digest emails.

### Audit

In scope: append-only activity log for authentication, ticket, role, permission, master-data, and workflow events; filters by date and actor.

Out of scope: log export, SIEM integration, tamper-evident hashing.

### Reporting

In scope: dashboard totals by status and division, recent tickets, ticket-code monitoring, scope-aware aggregates.

Out of scope: scheduled reports, CSV export, custom report builder, SLA breach analytics.

## 1.5 User Base

| Role | Primary job |
| --- | --- |
| User | Creates tickets and confirms completion |
| Agent | Works assigned tickets, comments, sets Pending, marks Fixed |
| Head of Division | Acknowledges, prioritizes, assigns, comments, sets Pending or Fixed |
| Admin | Manages users, roles, divisions, projects, categories, workflows, audit, and all tickets |

Registration defaults to User. Only an Admin changes a user's role.

## 1.6 Business Workflow

~~~text
on ticket.submit(requester, destinationDivision):
    create ticket(status = Open, priority = Medium)
    issue ticket code (TKT-YYYYMMDD-NNNN)
    notify destination division lead
    run workflows for ticket.created

on headOfDivision.open(ticket):
    if ticket.status == Open:
        ticket.status = Acknowledged

on headOfDivision.assign(ticket, agent):
    require agent.division == ticket.destinationDivision
    ticket.assignee = agent
    ticket.status = In Progress
    notify agent and requester
    run workflows for ticket.status_changed

on agentOrHead.markPending(ticket, estimate, range, reason):
    require ticket.status == In Progress
    ticket.status = Pending
    notify requester

on agentOrHead.resume(ticket):
    require ticket.status == Pending
    ticket.status = In Progress

on agentOrHead.markFixed(ticket):
    require ticket.status == In Progress
    ticket.status = Fixed
    notify requester

on requester.confirm(ticket, answer):
    require ticket.status == Fixed and requester is the creator
    if answer == Yes: ticket.status = Done
    if answer == No:  ticket.status = In Progress
    notify assignee and division lead
~~~

The backend enforces this machine. The UI only renders the actions the current state and role allow.

## 1.7 Assumptions and Known Constraints

1. `[ASSUMED Q-11]` Up to 200 registered users, 50 concurrent users, 1,000 tickets per month, 5 GB attachment storage per year. Review after 30 days of production usage.
2. `[ASSUMED Q-12]` No external deadline; internal MVP target is 8 weeks after spec approval.
3. `[ASSUMED Q-13]` Success metrics: median first response under 1 business day, at least 80% resolved within the agreed SLA, at least 90% weekly active staff, 100% of auth/ticket/role events audited.
4. `[ASSUMED Q-22]` Notifications are polled every 30 seconds and refetched on window focus. The BA does not require real-time delivery.
5. `[ASSUMED Q-23]` Dates are stored and transmitted as ISO 8601 (`YYYY-MM-DD`); the UI shows an unambiguous format until the BA confirms DD/MM versus MM/DD (finding F-07).
6. The BA approval is still pending (finding F-06). This spec follows the corrected US/AC numbering from Gate 0.10b.
7. The team is three developers. The architecture must stay operable by that team.
8. The system is internal and single-tenant. No public sign-up beyond the company network is assumed.

## 1.8 Out of Scope (global)

- Mobile applications, public portals, and partner APIs.
- SSO, MFA, and directory synchronization.
- Email or push ticket notifications.
- Real-time collaboration, websockets, and presence.
- External search engines, message queues, and object storage.
- Billing, SLA engines, and custom report builders.
- Hard deletion of history. Archive is soft delete.

## 1.9 Traceability

- Business source: `docs/business/Doc_BA_Ticketing_Support_System.xlsx` (local-only, gitignored)
- Findings and corrected numbering: `docs/business/BA_FINDINGS.md`
- Decisions: `docs/decisions/_index.md`
- API contracts: `docs/api-specs/` (written next)