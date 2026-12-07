# Gate 0.9 — Foundation Scaffold

> CI update: the path-filtered pipeline in this record was replaced by four always-on jobs in `2026-12-07-ci-four-jobs.md`.

| Field | Content |
| --- | --- |
| **Decision** | Build the foundation scaffold as proposed: Bun workspaces, SolidJS web, Elysia API, Drizzle schema for identity/organization, module stubs, CI, and Docker. |
| **Date** | 2026-12-07 |
| **Question** | Q-10 |
| **Decider** | Tech Lead (project owner) |

## Delivered

| Area | Artifact |
| --- | --- |
| Workspace | Root `package.json` with Bun workspaces; `apps/api`, `apps/web`, `packages/shared`, `packages/config` |
| API | Elysia app with health endpoints, eight module stubs, env loader, Drizzle client, domain-event bus |
| Database | 9 tables: divisions, roles, permissions, role_permissions, users, sessions, password_reset_tokens, projects, categories |
| Seed | Roles, 33 permissions, role matrix, 6 divisions, 2 projects, 4 categories, admin user |
| Web | SolidJS + Vite + Tailwind scaffold with Dashboard and Login screens, typed Eden client |
| Shared | Role names, ticket statuses, priority, state transitions, permission keys, ticket-code and attachment rules |
| Infra | Dockerfile, compose + dev override, Caddyfile, health/readiness endpoints, dev-only reset-state hook |
| CI | GitHub Actions with path-filtered shared/api/web jobs |

## Version pins and deviations

| Item | Version / note |
| --- | --- |
| SolidJS | **1.9.20**, pinned below the 2.x line because `vite-plugin-solid`, `@solidjs/router`, and Kobalte currently target Solid 1.x |
| Solid Router | 0.15.4 |
| TypeScript | 7.0.2 |
| Biome | 2.6.10 |
| Vite | 8.4.1 |
| Vitest | 5.1.2 |
| Elysia | 1.4.32 |
| Drizzle ORM / Kit | 0.45.4 / 0.31.11 |
| PostgreSQL | 17-alpine |
| Dev database port | Host **5433** (mapped to container 5432) because host port 5432 is occupied by a local PostgreSQL installation on this machine |

## Deferred to the Spec phase

Ticket, comment, attachment, workflow, notification, and audit tables are **not** created yet. The BA document has unresolved numbering and missing-AC defects (F-02, F-03, F-04), so building those tables now would encode guesses. They arrive with the technical spec and the first feature cards.

## Verification evidence

| Check | Result |
| --- | --- |
| `bun run typecheck` | Pass (shared, api, web) |
| `bun run lint` | Pass (Biome, 45 files) |
| `bun run test` | Pass — shared 5, api 2, web 2 |
| `bun run build` | Pass — Vite production build |
| Drizzle migrate | Pass — migration `0000_spotty_dragon_man.sql` applied |
| Drizzle seed | Pass — 4 roles, 33 permissions, 56 role-permission rows, 1 user, 6 divisions |
| `/healthz` | 200 `{"status":"ok"}` |
| `/readyz` | 200 `{"status":"ready"}` with database reachable |
| Docker image | `fasticket-api:scaffold` builds successfully |

## Challenge / risks

- Bun and Elysia are younger than Node; native Node-only packages remain a review risk.
- The Solid 1.x pin must be lifted deliberately when the ecosystem supports Solid 2.
- The generated Drizzle migration is reviewed like code; schema changes never run manually against shared databases.
- No authentication endpoint exists yet; the schema and module stubs are ready, but login is a feature card.

## Consequences

- Feature cards can start from a green baseline.
- Business defects F-01–F-04 still block the Spec phase, not the scaffold.
- The Phase 0 exit gate remains open until the Tech Lead accepts this report.
