# 04 — Tech Stack

**Version:** 0.1  
**Date:** 2026-12-07  
**Author:** Tech Lead  
**Status:** Draft for review  
**Phase:** Spec

## 4.1 Runtime and Language

| Component | Technology | Version | Justification |
| --- | --- | --- | --- |
| Runtime | Bun | 1.4.3 | One runtime for API, tests, scripts, and package management; native Argon2id and CSPRNG |
| Language | TypeScript | 7.0.2 | Strict typing across FE and BE; shared constants and schemas |
| Module system | ESM | native | Bun and Vite both consume ESM directly |

## 4.2 Backend

| Component | Technology | Version | Justification |
| --- | --- | --- | --- |
| Framework | Elysia | 1.4.32 | Bun-native, typed routes, Eden generation, low ceremony |
| API style | REST | n/a | HTTP semantics for CRUD, pagination, statuses, caching |
| Validation | TypeBox | 0.34.52 | Shared with the frontend; Elysia peer dependency |
| Data layer | Drizzle ORM | 0.45.4 | SQL-like, type-safe, no runtime client generation |
| Driver | postgres.js | 4.2.0 | Mature PostgreSQL driver on Bun |
| Migrations | drizzle-kit | 0.31.11 | One generate and one migrate command |
| Email | Nodemailer | latest at wire-up | SMTP transport without a vendor SDK |

## 4.3 Frontend

| Component | Technology | Version | Justification |
| --- | --- | --- | --- |
| Framework | SolidJS | 1.9.20 | Fine-grained reactivity, small bundle, confirmed in the BA header |
| Build | Vite | 8.4.1 | Fast dev server and production build |
| Router | @solidjs/router | 0.15.4 | File-light SPA routing |
| Server state | TanStack Solid Query | 5.108.6 | Cache, refetch, pagination, polling for notifications |
| Forms | TanStack Solid Form | 1.33.6 | Field state, cross-field validators, Kobalte binding |
| UI primitives | Kobalte | 0.13.15 | Accessible headless components without a design lock-in |
| Styling | Tailwind CSS | 4.3.5 | Utility styling with a small CSS output |
| API client | Eden Treaty | 1.4.9 | Type-safe client generated from the Elysia app type |

## 4.4 Data and Storage

| Component | Technology | Version | Justification |
| --- | --- | --- | --- |
| Database | PostgreSQL | 17 (alpine) | ACID, JSONB, partial indexes, strong reporting |
| Attachments | Local volume | n/a | 10 MB files; simpler than object storage at this scale |
| Search | PostgreSQL `pg_trgm` | extension | Trigram index for title and code search without an external engine |
| Backup | `pg_dump` + restic or rclone | n/a | Off-box backup with retention |

## 4.5 Security

| Component | Technology | Justification |
| --- | --- | --- |
| Password hashing | Bun.password Argon2id | Native, memory-hard, no extra dependency |
| Session token | 32-byte CSPRNG, SHA-256 at rest | Opaque, revocable, no JWT revocation problem |
| Authorization | Dynamic RBAC plus row scope | Matches the editable permission matrix |
| CSRF | SameSite=Lax cookie, Origin/Referer check, CORS allowlist | Protects mutating requests |
| Rate limit | In-memory sliding window | Single API instance |
| Proxy | Nginx | Single domain, TLS, 15 MB upload limit, forwarded headers |

## 4.6 Testing and Tooling

| Component | Technology | Version | Justification |
| --- | --- | --- | --- |
| Lint and format | Biome | 2.6.10 | One fast tool for both |
| API tests | bun:test | bundled | No extra runner |
| Web unit tests | Vitest | 5.1.2 | Solid and Vite integration |
| End to end | Playwright | first e2e card | Browser-level evidence per AC |
| CI | GitHub Actions | n/a | Path-filtered workspace jobs |
| Containers | Docker Compose | 29.x engine | One VPS deployment |
| Web server | Nginx | 1.27-alpine | Production proxy and static files |

## 4.7 What We Deliberately Do NOT Use

| Tool | Reason |
| --- | --- |
| Redis | No cache or queue need at the stated volume; adds a service to operate |
| Message queue | Workflow and notifications run in-process inside the ticket transaction |
| Elasticsearch | PostgreSQL trigram search covers ticket and code lookup |
| S3 or MinIO | 10 MB attachments fit a backed-up local volume |
| GraphQL | CRUD and fixed screens do not need flexible queries |
| tRPC | REST with Eden already gives typed clients |
| Prisma | Drizzle is lighter and SQL-first |
| Zod | TypeBox is shared with Elysia; a second schema library duplicates rules |
| Lucia, Better Auth | Custom session model is small and the requirements are specific |
| Kubernetes | Operationally disproportionate for three developers |
| Microservices | One deployable keeps transactions and debugging simple |

## 4.8 Version Pinning Policy

1. `bun.lock` is committed. Every dependency has one resolved version per lockfile.
2. Patch and minor upgrades arrive through a pull request that runs the full check.
3. A major upgrade requires a decision record with the migration cost.
4. The Solid 1.x pin is deliberate. Lifting it to Solid 2 requires confirming that Vite, Router, Kobalte, and TanStack Query support it.
5. Runtime images are pinned by tag and digest in production compose.