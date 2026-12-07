# Gate 0.4 — Database and Migration Toolchain

| Field | Content |
| --- | --- |
| **Decision** | **PostgreSQL 17** as the primary datastore, with **Drizzle ORM** and `drizzle-kit` for migrations plus a seeded development dataset. |
| **Date** | 2026-12-07 |
| **Question** | Q-04 |
| **Decider** | Tech Lead (project owner) |

## Reason

The BA document defines a strongly relational domain: users belong to divisions and roles, roles own permissions, tickets reference category/project/division/assignee, and comments, attachments, notifications, and audit rows hang off tickets. Status transitions (Open → Acknowledged → In Progress → Pending → Fixed → Done) need transactional integrity, and the dashboard/reporting ACs need aggregation queries. PostgreSQL provides ACID, JSONB where flexible payloads help (workflow trigger/condition/action), partial indexes, and strong reporting. Drizzle is TypeScript-first, emits SQL the team can read, and needs no generated client at runtime, which fits Elysia/Bun.

## Rejected alternatives

| Alternative | Why rejected |
| --- | --- |
| PostgreSQL 17 + Prisma | Same database, but a generated client and heavier runtime; extra ceremony without a benefit this team needs. |
| MySQL 8 + Prisma | Workable for CRUD, but weaker JSON, partial index, and reporting features than PostgreSQL. |
| SQLite + Drizzle | Zero-ops, but limited write concurrency and a harder backup/migration path if usage grows. |

## Challenge (presented before closing)

PostgreSQL adds operational work: backups, connection pooling, upgrades, and a running service in every environment. SQLite would remove that burden for a small internal tool. The source document does not state expected volume (finding F-08), so the Tech Lead chose PostgreSQL to avoid a migration later and accepted the ops cost.

## Consequences

- `docker compose` runs PostgreSQL 17 for local development.
- Schema changes ship as reviewed Drizzle migrations; no manual SQL against shared databases.
- One documented migrate command and one seed command are required before feature cards start.
- Redis, a queue, a search engine, and object storage are **not** introduced for MVP. Attachments storage is decided at the Deployment gate; search uses PostgreSQL.
