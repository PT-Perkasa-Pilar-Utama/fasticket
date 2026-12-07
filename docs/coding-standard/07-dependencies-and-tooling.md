# 07 — Dependencies and Tooling

## 7. Tooling

### 7.1 Bun workspaces and one lockfile

Run `bun install` at the repository root. Commit `bun.lock`. CI uses `bun install --frozen-lockfile`. Rationale: one resolved version set.

### 7.2 Do not add a dependency without a need

A new package requires a stated problem, a check that the platform or an existing package cannot solve it, and a version pin. A major dependency change needs a decision record.

### 7.3 Approved stack

| Concern | Approved |
| --- | --- |
| Runtime | Bun, TypeScript |
| API | Elysia, TypeBox, Drizzle, postgres.js |
| Web | SolidJS, Vite, TanStack Query, TanStack Form, Kobalte, Tailwind |
| Validation | TypeBox |
| Tests | bun:test, Vitest, Playwright |
| Lint and format | Biome |
| Database | PostgreSQL 17 |

### 7.4 Banned without a new decision

| Package or tool | Reason |
| --- | --- |
| Zod | TypeBox is the single schema source |
| Prisma | Drizzle is the approved data layer |
| Redis or a queue | No queue in MVP |
| Elasticsearch | PostgreSQL trigram search |
| Lucia or Better Auth | Custom session design is approved |
| ESLint or Prettier | Biome is the single tool |
| Node-only native addons | Bun runtime compatibility |

### 7.5 Verification commands are the gate

`bun run typecheck`, `bun run lint`, `bun run test`, and `bun run build` must pass. `bun run check` runs all four.

### 7.6 CI runs on every pull request

GitHub Actions runs four jobs: `quality` (Biome lint and format), `shared`, `api`, and `web`. All four run on every push and pull request, and a red check blocks merge.

### 7.7 Runtime images are pinned

Production images use a pinned tag and digest. No `latest` in production compose.

### 7.8 Configuration goes through one env module

Read environment variables only in `apps/api/src/shared/env.ts`. No raw `Bun.env` in services, routes, or components.

### 7.9 Pre-commit hooks are planned

Local hooks are not installed yet. The setup card installs them and reads the `pr-hygiene` block in [10-comments-commits-and-docs.md](10-comments-commits-and-docs.md). Until then, the CI gate is the enforced path.