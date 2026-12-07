# FasTicket

Internal **Ticketing Support System** (Product ID PRD-009) for PT. Perkasa Pilar Utama.

## Status

Foundation scaffold. Every structural choice is recorded in <code>docs/decisions/</code>; the project is ready for the first feature cards.

## Stack

| Layer | Choice |
| --- | --- |
| Frontend | SolidJS + Vite + TypeScript |
| Backend | ElysiaJS on Bun + TypeScript |
| Database | PostgreSQL 17 + Drizzle ORM |
| Architecture | Modular monolith, 8 domain modules |
| Auth | Custom hashed server-side sessions + two-layer RBAC |
| Deployment | Docker Compose on one VPS (app + PostgreSQL + Nginx) |
| Repository | Bun workspaces monorepo |

## Quick start

Prerequisites: Bun 1.4+ and Docker.

~~~bash
# 1. Environment
cp .env.example .env            # Windows: copy .env.example .env

# 2. Database
docker compose -f infra/compose.yaml -f infra/compose.dev.yaml up -d db

# 3. Dependencies
bun install

# 4. Schema and seed
bun run --cwd apps/api db:generate
bun run --cwd apps/api db:migrate
bun run --cwd apps/api db:seed

# 5. Run
bun run dev:api                 # http://localhost:3000
bun run dev:web                 # http://localhost:5173
~~~

## Scripts

| Command | What it does |
| --- | --- |
| <code>bun run typecheck</code> | TypeScript check across all workspaces |
| <code>bun run lint</code> | Biome lint and format check |
| <code>bun run format</code> | Biome format write |
| <code>bun run test</code> | Unit tests across all workspaces |
| <code>bun run build</code> | Build the SolidJS frontend |
| <code>bun run check</code> | typecheck + lint + test + build |
| <code>bun run --cwd apps/api db:generate</code> | Generate a Drizzle migration |
| <code>bun run --cwd apps/api db:migrate</code> | Apply migrations |
| <code>bun run --cwd apps/api db:seed</code> | Seed roles, divisions, admin, sample data |

## Layout

~~~text
fasticket/
├─ apps/
│  ├─ api/                 # ElysiaJS on Bun (modular monolith)
│  │  ├─ src/modules/      # identity, users, organization, tickets, workflow, notifications, audit, reporting
│  │  ├─ src/shared/       # env, db, events
│  │  ├─ src/app.ts
│  │  └─ src/server.ts
│  └─ web/                 # SolidJS + Vite
│     └─ src/              # routes, components, lib, styles
├─ packages/
│  ├─ shared/              # constants and cross-track types
│  └─ config/              # base tsconfig
├─ infra/                  # compose, Dockerfile, nginx.conf, optional Caddyfile
├─ docs/
│  ├─ business/            # BA document + findings
│  ├─ decisions/           # one dated decision per gate
│  ├─ technical-specs/     # written in the Spec phase
│  └─ api-specs/           # written in the Spec phase
└─ AGENTS.md               # canonical agent governance
~~~

## Working rules

- FE and BE are separate tracks: FE cards never contain backend work, BE cards never contain UI work.
- Components consume data only through the typed Eden client in <code>apps/web/src/lib/api.ts</code>; direct <code>fetch</code> is forbidden.
- Each module owns its tables; cross-module repository imports are forbidden. Use the module service or the domain-event bus.
- Ticket status transitions go through one backend state machine; the API cannot jump states.
- Every structural decision is recorded in <code>docs/decisions/</code> before code depends on it.
- Business gaps are tracked in <code>docs/business/BA_FINDINGS.md</code>; never invent a requirement to fill a gap.

## Source documents

- BA workbook: <code>docs/business/Doc_BA_Ticketing_Support_System.xlsx</code>
- BA findings: <code>docs/business/BA_FINDINGS.md</code>
- Decision log: <code>docs/decisions/_index.md</code>
- Agent governance: <code>AGENTS.md</code>
