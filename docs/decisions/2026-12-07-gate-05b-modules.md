# Gate 0.5b — Module Boundaries

> **Updated 2026-12-14:** the Workflow module is out of scope for the MVP. See `2026-12-14-us19-workflow-out-of-scope.md`. The module name remains reserved; the other seven modules are delivered.


| Field | Content |
| --- | --- |
| **Decision** | Eight domain modules: **Identity & Access, Users & Roles, Organization, Tickets, Workflow, Notifications, Audit, Reporting**. |
| **Date** | 2026-12-07 |
| **Question** | Q-06 |
| **Decider** | Tech Lead (project owner) |

## Reason

Each module maps to a distinct bounded area in the BA document with its own rules and access scope:

| Module | Owns | Source stories |
| --- | --- | --- |
| Identity & Access | Login, logout, registration, password reset, session lifecycle | US-06, US-07, US-17, US-24 |
| Users & Roles | User CRUD, role CRUD, permission matrix | US-01, US-02 |
| Organization | Divisions, projects, categories | US-03, US-04, US-05 |
| Tickets | Ticket CRUD, comments, attachments, priority, assignment, status transitions | US-08–US-13, US-20–US-23 |
| Workflow | Workflow CRUD, activation, simulation | US-19 (Workflow) |
| Notifications | In-app notification list and unread count | US-14 |
| Audit | Activity recording and querying | US-18 |
| Reporting | Dashboard, recent tickets, ticket-code monitoring | US-15, US-16 |

## Rejected alternatives

| Alternative | Why rejected |
| --- | --- |
| Merge Notifications + Audit | Fewer modules, but two concerns with different access rules (audit is Admin-only) would share a surface. |
| Merge Reporting into Tickets | Reporting would bind dashboard queries to the ticket module's internals instead of reading a stable interface. |
| Simplify to 5–6 modules | Faster to start, but forces unrelated rules into shared modules and makes later separation harder. |

## Challenge (presented before closing)

Eight modules can be over-engineered for three developers. The Tech Lead accepted the split because a module here is a folder plus a service interface, not a deployment unit; a module that stays trivial can be merged later at low cost. The real cost is the dependency rule, which the team must enforce in review.

## Consequences

- Each module owns its tables; cross-module repository imports are forbidden.
- Modules talk through public service interfaces or in-process domain events.
- Shared kernel package holds IDs, clock, errors, pagination, and result types.
- Folder structure gate will mirror these module names.
