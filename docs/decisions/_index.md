# Decision Log — Index

One decision per dated file. The newest decisions are listed last. A gate that is not recorded here was not closed.

| # | Date | Gate | Decision | File |
| --- | --- | --- | --- | --- |
| 1 | 2026-12-07 | 0.1 Source doc | BA `Doc_BA_Ticketing Support System` (PRD-009) is the source of truth | `2026-12-07-gate-01-source-doc.md` |
| 2 | 2026-12-07 | 0.2 FE stack | SolidJS + Vite + TypeScript | `2026-12-07-gate-02-fe-stack.md` |
| 3 | 2026-12-07 | 0.3 BE stack | ElysiaJS + Bun + TypeScript | `2026-12-07-gate-03-be-stack.md` |
| 4 | 2026-12-07 | 0.4 Database | PostgreSQL 17 + Drizzle ORM | `2026-12-07-gate-04-database.md` |
| 5 | 2026-12-07 | 0.5 Architecture | Modular monolith | `2026-12-07-gate-05-architecture.md` |
| 6 | 2026-12-07 | 0.5b Modules | Eight domain modules | `2026-12-07-gate-05b-modules.md` |
| 7 | 2026-12-07 | 0.6 Auth | Hashed server-side sessions + two-layer RBAC/row scope | `2026-12-07-gate-06-auth.md` |
| 8 | 2026-12-07 | 0.7 Deployment | Docker Compose on one VPS, staging + prod | `2026-12-07-gate-07-deployment.md` |
| 9 | 2026-12-07 | 0.8 Repository | Bun workspaces monorepo | `2026-12-07-gate-08-folder-structure.md` |
| 10 | 2026-12-07 | 0.9 Scaffold | Foundation scaffold built and verified | `2026-12-07-gate-09-scaffold.md` |
| 11 | 2026-12-07 | 0.10b BA findings | Blocking F-01–F-04 resolved by renumbering + tagged assumptions | `2026-12-07-gate-10b-ba-resolution.md` |

## Open assumptions

| Tag | Assumption | Owner | Resolve by |
| --- | --- | --- | --- |
| `[ASSUMED Q-08]` | VPS baseline 2 vCPU / 4 GB RAM / 40 GB SSD | Tech Lead | First deployment |
| `[ASSUMED Q-09]` | Domain/subdomain names for staging and production | Tech Lead | Deployment gate follow-up |

## Open business findings

See `docs/business/BA_FINDINGS.md` (F-01 … F-09). Blocking before Spec: F-01, F-02, F-03, F-04.
