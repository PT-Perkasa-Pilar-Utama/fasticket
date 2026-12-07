# Gate 0.8 — Repository and Folder Structure

> CI update: the path-filtered pipeline in this record was replaced by four always-on jobs in `2026-12-07-ci-four-jobs.md`.

| Field | Content |
| --- | --- |
| **Decision** | **Bun workspaces monorepo**: `apps/api`, `apps/web`, `packages/shared`, `packages/config`, `infra`, `docs`. |
| **Date** | 2026-12-07 |
| **Question** | Q-09 |
| **Decider** | Tech Lead (project owner) |

## Reason

Frontend and backend are TypeScript, share the same ticket statuses, permission names, and API contract, and are built by a three-person team. One repository lets `packages/shared` hold those constants and types once, gives one CI pipeline and one review queue, and keeps the FE/BE tracks separated by folder and by card prefix rather than by repository. The API client is generated from Elysia via Eden, so the shared package does not need to duplicate DTOs.

## Proposed tree

```text
fasticket/
├─ apps/
│  ├─ api/                 # ElysiaJS on Bun (modular monolith)
│  │  ├─ src/
│  │  │  ├─ modules/       # identity, users, organization, tickets, workflow, notifications, audit, reporting
│  │  │  ├─ shared/        # db, http, events, errors, env
│  │  │  ├─ app.ts
│  │  │  └─ server.ts
│  │  ├─ drizzle/          # generated migrations
│  │  └─ tests/
│  └─ web/                 # SolidJS + Vite
│     ├─ src/
│     │  ├─ routes/
│     │  ├─ components/
│     │  ├─ lib/           # api client, session, query keys
│     │  └─ styles/
│     └─ tests/
├─ packages/
│  ├─ shared/              # TypeBox schemas, constants, types
│  └─ config/              # tsconfig bases, Biome config
├─ infra/
│  ├─ compose.yaml
│  ├─ compose.dev.yaml
│  ├─ Caddyfile
│  └─ scripts/
├─ docs/
│  ├─ business/
│  ├─ decisions/
│  ├─ technical-specs/
│  └─ api-specs/
├─ .github/workflows/
├─ AGENTS.md
├─ package.json
└─ .env.example
```

## Rejected alternatives

| Alternative | Why rejected |
| --- | --- |
| Polyrepo FE + BE | Independent CI, but duplicated contract and drift between two repositories for a three-person team. |
| Monorepo with per-domain packages | Strongest isolation, but workspace/build ceremony exceeds the benefit at this team size. |
| Single package | Simplest, but merges the FE and BE tracks and violates the no-fullstack rule. |

## Challenge (presented before closing)

A monorepo couples CI: an FE-only change can still trigger the API pipeline, and workspace versions must move together. The Tech Lead accepted this with path-filtered CI jobs and a rule that `packages/shared` contains no framework code.

## Consequences

- Root `package.json` declares Bun workspaces; `bun install` runs once at the root.
- FE and BE may import `@fasticket/shared`; they may not import each other's source.
- `packages/shared` is framework-free: constants, TypeBox schemas, and inferred types only.
- CI runs separate jobs for `apps/api`, `apps/web`, and `packages/*` based on changed paths.
