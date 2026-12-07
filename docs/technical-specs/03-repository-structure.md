# 03 — Repository Structure

**Version:** 0.1  
**Date:** 2026-12-07  
**Author:** Tech Lead  
**Status:** Draft for review  
**Phase:** Spec

## 3.1 Tree

~~~text
fasticket/
├─ apps/
│  ├─ api/
│  │  ├─ src/
│  │  │  ├─ modules/
│  │  │  │  ├─ identity/
│  │  │  │  ├─ users/
│  │  │  │  ├─ organization/
│  │  │  │  ├─ tickets/
│  │  │  │  ├─ workflow/
│  │  │  │  ├─ notifications/
│  │  │  │  ├─ audit/
│  │  │  │  └─ reporting/
│  │  │  ├─ shared/
│  │  │  │  ├─ db/          # client, schema, seed
│  │  │  │  ├─ events.ts    # in-process domain events
│  │  │  │  └─ env.ts
│  │  │  ├─ app.ts
│  │  │  └─ server.ts
│  │  ├─ drizzle/           # generated migrations and metadata
│  │  └─ tests/
│  └─ web/
│     ├─ src/
│     │  ├─ routes/
│     │  ├─ components/
│     │  ├─ lib/            # Eden client, forms, query keys
│     │  └─ styles/
│     └─ tests/
├─ packages/
│  ├─ shared/
│  │  └─ src/
│  │     ├─ constants.ts
│  │     ├─ schemas/
│  │     └─ forms/          # TypeBox to TanStack Form adapter
│  └─ config/               # base tsconfig
├─ infra/
│  ├─ compose.yaml
│  ├─ compose.dev.yaml
│  ├─ api.Dockerfile
│  ├─ nginx.conf
│  ├─ nginx.ssl.conf.example
│  └─ Caddyfile            # optional local development only
├─ docs/
│  ├─ business/
│  ├─ decisions/
│  ├─ technical-specs/
│  └─ api-specs/
├─ .github/
│  ├─ actions/setup/
│  └─ workflows/ci.yml
├─ AGENTS.md
├─ README.md
├─ package.json
├─ bun.lock
└─ biome.json
~~~

## 3.2 Folder Purpose

| Path | Purpose |
| --- | --- |
| `apps/api/src/modules/<name>` | One bounded area. Routes, service, repository, and tests for that module only. |
| `apps/api/src/shared` | Cross-cutting infrastructure: DB client, env, domain events. No business rules. |
| `apps/api/drizzle` | Generated migration SQL and metadata. Never edited by hand after generation. |
| `apps/web/src/routes` | One folder per screen group. Components never query the database directly. |
| `apps/web/src/lib` | Eden client, TanStack Query keys, TanStack Form bindings, formatters. |
| `packages/shared` | Framework-free constants, TypeBox schemas, and types shared by FE and BE. |
| `packages/config` | Base TypeScript configuration. |
| `infra` | Deployment artifacts. Nginx is production; Caddy is optional local. |
| `docs/decisions` | One dated file per structural or spec decision. |

## 3.3 Module Folder Convention

~~~text
modules/tickets/
├─ index.ts          # registers routes on the Elysia app
├─ routes.ts         # HTTP handlers, validation, status codes
├─ service.ts        # business rules, state machine, row scope
├─ repository.ts     # SQL through Drizzle, active-row filters
├─ events.ts         # event names and payload types owned by this module
└─ service.test.ts
~~~

A module may import from `packages/shared` and from its own folder. It may not import another module's `repository.ts` or `service.ts` internals; it calls the owner's exported service function.

## 3.4 Naming

- Folders and files: kebab-case or lowercase singular (`tickets`, `password-reset`).
- TypeScript types and components: PascalCase.
- Functions and variables: camelCase.
- Database tables: plural snake_case (`workflow_executions`).
- API paths: plural kebab-case (`/api/workflow-executions`).
- Permission keys: `module.action` (`ticket.assign_member`).
- UI copy: Indonesian, verbatim from the BA.

## 3.5 Dependency Rules

1. `apps/web` may import `packages/shared` and the API type only. It may not import API runtime files.
2. `apps/api` may import `packages/shared`. It may not import web code.
3. `packages/shared` may not import Elysia, Drizzle, SolidJS, or Node/Bun APIs.
4. No circular imports between modules.
5. A module never reaches into another module's tables.

## 3.6 Tests

| Layer | Tool | Location |
| --- | --- | --- |
| Shared constants and adapters | `bun:test` | `packages/shared/src/*.test.ts` |
| API services and state machine | `bun:test` | `apps/api/src/modules/*/service.test.ts` |
| API HTTP contracts | `bun:test` with `app.handle` | `apps/api/tests/` |
| Web utilities and form adapters | Vitest | `apps/web/src/**/*.test.ts` |
| End to end | Playwright (first e2e card) | `apps/web/e2e/` |