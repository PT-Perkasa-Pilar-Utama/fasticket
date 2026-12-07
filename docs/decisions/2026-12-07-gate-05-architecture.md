# Gate 0.5 — Architecture Style

| Field | Content |
| --- | --- |
| **Decision** | **Modular monolith**: one Elysia application, one PostgreSQL database, eight domain modules with enforced boundaries. |
| **Date** | 2026-12-07 |
| **Question** | Q-05 |
| **Decider** | Tech Lead (project owner) |

## Reason

The team is three developers (two FE, one BE) and the BA document describes one internal helpdesk with a single workflow, not independently scaling products. One deployable keeps operations, local development, and debugging simple. The BA document still contains clearly separable bounded areas (identity, users/roles, organization data, tickets, workflow, notifications, audit, reporting), so a single app can be split into modules without a distributed system.

## Rejected alternatives

| Alternative | Why rejected |
| --- | --- |
| Layered monolith | Faster to start, but a global route/service/repository layering couples unrelated domains and makes later extraction expensive. |
| Microservices | Independent scaling and deployment, but the operational surface (many services, queues, tracing, versioned contracts) is disproportionate for three developers and an internal tool. |
| Serverless functions | Managed scaling, but a poor fit for a long-lived Elysia/Bun app with pooled database connections, and it fragments the domain. |

## Challenge (presented before closing)

A modular monolith degrades into a big ball of mud when modules call each other's tables or internal functions directly. The Tech Lead accepted this risk with the mitigation that boundaries are enforced by code review: no cross-module table access, cross-module calls only through each module's public service, and shared types in a shared kernel package.

## Consequences

- One container image deploys the API; one PostgreSQL instance backs it.
- Every module owns its tables and exposes a service interface; direct imports of another module's repository are forbidden.
- Domain events (ticket created, status changed, comment added) feed notifications and audit instead of direct calls.
- Module boundaries are confirmed in the following gate before the folder structure is fixed.
