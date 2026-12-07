# 06 — Data Model

**Version:** 0.1  
**Date:** 2026-12-07  
**Author:** Tech Lead  
**Status:** Draft for review  
**Phase:** Spec

## 6.1 ERD

~~~mermaid
erDiagram
  divisions ||--o{ users : contains
  divisions ||--o{ tickets : destination
  roles ||--o{ users : assigned
  roles ||--o{ role_permissions : grants
  permissions ||--o{ role_permissions : in
  categories ||--o{ tickets : classifies
  projects ||--o{ tickets : optional
  users ||--o{ tickets : creates
  users ||--o{ tickets : assigned
  tickets ||--o{ ticket_comments : has
  tickets ||--o{ ticket_attachments : has
  users ||--o{ sessions : owns
  users ||--o{ password_reset_tokens : owns
  users ||--o{ notifications : receives
  tickets ||--o{ notifications : about
  workflows ||--o{ workflow_executions : runs
  tickets ||--o{ workflow_executions : target
  users ||--o{ audit_logs : acts
~~~

## 6.2 Conventions

- Primary keys are UUID v4, except `ticket_code_counters.day`.
- All timestamps are `timestamptz`, stored in UTC, rendered in `Asia/Jakarta` (`[ASSUMED Q-24]`).
- Every mutable table has `created_at` and `updated_at`.
- Soft-deletable tables have `deleted_at timestamptz null`.
- Enumerations are `varchar` with `CHECK` constraints, not PostgreSQL enums, so adding a value is a normal migration.
- Money and decimals are absent; sizes are integer bytes.

## 6.3 Tables

### divisions

| Column | Type | Null | Default | Key | Notes |
| --- | --- | --- | --- | --- | --- |
| id | uuid | no | gen_random_uuid() | PK | |
| name | varchar(120) | no | | | Example: Infrastructure |
| created_at | timestamptz | no | now() | | |
| updated_at | timestamptz | no | now() | | |
| deleted_at | timestamptz | yes | null | | Active rows filter null |

### roles

| Column | Type | Null | Default | Key | Notes |
| --- | --- | --- | --- | --- | --- |
| id | uuid | no | gen_random_uuid() | PK | |
| name | varchar(80) | no | | partial unique | Unique where deleted_at is null |
| description | text | yes | null | | |
| is_system | boolean | no | false | | Admin, User, Agent, Head of Division are system roles |
| created_at, updated_at | timestamptz | no | now() | | |
| deleted_at | timestamptz | yes | null | | |

### permissions

| Column | Type | Null | Default | Key | Notes |
| --- | --- | --- | --- | --- | --- |
| id | uuid | no | gen_random_uuid() | PK | |
| key | varchar(80) | no | | unique | Example: ticket.assign_member |
| module | varchar(40) | no | | | ticket, workflow, division, project, category, user, role |
| action | varchar(40) | no | | | create, read, update, delete, assign_member, set_priority, execute, assign_role, assign_permission |
| created_at | timestamptz | no | now() | | |

### role_permissions

| Column | Type | Null | Default | Key | Notes |
| --- | --- | --- | --- | --- | --- |
| role_id | uuid | no | | PK, FK roles.id cascade | |
| permission_id | uuid | no | | PK, FK permissions.id cascade | |
| created_at | timestamptz | no | now() | | |

### users

| Column | Type | Null | Default | Key | Notes |
| --- | --- | --- | --- | --- | --- |
| id | uuid | no | gen_random_uuid() | PK | |
| username | varchar(60) | no | | partial unique | Unique where deleted_at is null |
| email | varchar(255) | no | | partial unique | Unique where deleted_at is null |
| name | varchar(120) | no | | | |
| password_hash | text | no | | | Argon2id, owned by Users & Roles, read by Identity through a credential DTO |
| division_id | uuid | no | | FK divisions.id restrict | |
| role_id | uuid | no | | FK roles.id restrict | Default User |
| is_active | boolean | no | true | | Login requires true |
| created_at, updated_at | timestamptz | no | now() | | |
| deleted_at | timestamptz | yes | null | | |

### sessions

| Column | Type | Null | Default | Key | Notes |
| --- | --- | --- | --- | --- | --- |
| id | uuid | no | gen_random_uuid() | PK | |
| token_hash | varchar(64) | no | | unique | SHA-256 of the raw token |
| user_id | uuid | no | | FK users.id cascade | |
| expires_at | timestamptz | no | | index | |
| last_active_at | timestamptz | no | now() | | Throttled writes |
| ip_address | varchar(45) | yes | null | | From trusted proxy |
| user_agent | text | yes | null | | |
| created_at | timestamptz | no | now() | | |

### password_reset_tokens

| Column | Type | Null | Default | Key | Notes |
| --- | --- | --- | --- | --- | --- |
| id | uuid | no | gen_random_uuid() | PK | |
| token_hash | varchar(64) | no | | unique | |
| user_id | uuid | no | | FK users.id cascade | |
| expires_at | timestamptz | no | | | Default now + 30 minutes |
| used_at | timestamptz | yes | null | | Set on first use |
| created_at | timestamptz | no | now() | | |

### projects

| Column | Type | Null | Default | Key | Notes |
| --- | --- | --- | --- | --- | --- |
| id | uuid | no | gen_random_uuid() | PK | |
| name | varchar(160) | no | | | Example: JFAST |
| start_date | date | no | | | ISO date |
| end_date | date | yes | null | | Must be after start_date when present |
| created_at, updated_at | timestamptz | no | now() | | |
| deleted_at | timestamptz | yes | null | | |

### categories

| Column | Type | Null | Default | Key | Notes |
| --- | --- | --- | --- | --- | --- |
| id | uuid | no | gen_random_uuid() | PK | |
| name | varchar(160) | no | | | Example: New Email Creation |
| created_at, updated_at | timestamptz | no | now() | | |
| deleted_at | timestamptz | yes | null | | |

### tickets

| Column | Type | Null | Default | Key | Notes |
| --- | --- | --- | --- | --- | --- |
| id | uuid | no | gen_random_uuid() | PK | |
| ticket_code | varchar(20) | no | | unique | TKT-YYYYMMDD-NNNN |
| title | varchar(200) | no | | | |
| description | text | no | | | |
| category_id | uuid | no | | FK categories.id restrict | |
| project_id | uuid | yes | null | FK projects.id restrict | Optional |
| destination_division_id | uuid | no | | FK divisions.id restrict | |
| created_by_id | uuid | no | | FK users.id restrict | |
| assignee_id | uuid | yes | null | FK users.id restrict | |
| priority | varchar(10) | no | Medium | check Low, Medium, High, Urgent | |
| status | varchar(20) | no | Open | check Open, Acknowledged, In Progress, Pending, Fixed, Done | |
| pending_estimate | integer | yes | null | | Estimate value |
| pending_range | varchar(10) | yes | null | check Hours, Days, Weeks | |
| pending_reason | text | yes | null | | |
| pending_at | timestamptz | yes | null | | |
| acknowledged_at | timestamptz | yes | null | | |
| fixed_at | timestamptz | yes | null | | |
| done_at | timestamptz | yes | null | | |
| created_at, updated_at | timestamptz | no | now() | | |
| deleted_at | timestamptz | yes | null | | Admin archive only |

### ticket_code_counters

| Column | Type | Null | Default | Key | Notes |
| --- | --- | --- | --- | --- | --- |
| day | date | no | | PK | Asia/Jakarta calendar day |
| last_number | integer | no | 0 | | Last issued sequence |
| updated_at | timestamptz | no | now() | | |

### ticket_comments

| Column | Type | Null | Default | Key | Notes |
| --- | --- | --- | --- | --- | --- |
| id | uuid | no | gen_random_uuid() | PK | |
| ticket_id | uuid | no | | FK tickets.id cascade | |
| author_id | uuid | no | | FK users.id restrict | |
| body | text | no | | | Append-only |
| created_at | timestamptz | no | now() | | |

### ticket_attachments

| Column | Type | Null | Default | Key | Notes |
| --- | --- | --- | --- | --- | --- |
| id | uuid | no | gen_random_uuid() | PK | |
| ticket_id | uuid | no | | FK tickets.id cascade | |
| uploaded_by_id | uuid | no | | FK users.id restrict | |
| original_name | varchar(255) | no | | | |
| mime_type | varchar(100) | no | | | image/jpeg or image/png after sniffing |
| size_bytes | integer | no | | | |
| storage_key | varchar(255) | no | | unique | Relative path under UPLOAD_DIR |
| sha256 | varchar(64) | no | | | Integrity check |
| created_at | timestamptz | no | now() | | |

### notifications

| Column | Type | Null | Default | Key | Notes |
| --- | --- | --- | --- | --- | --- |
| id | uuid | no | gen_random_uuid() | PK | |
| user_id | uuid | no | | FK users.id cascade | Recipient |
| ticket_id | uuid | yes | null | FK tickets.id cascade | Context |
| type | varchar(40) | no | | | ticket_created, ticket_assigned, ticket_pending, ticket_fixed, ticket_done |
| title | varchar(160) | no | | | |
| body | text | yes | null | | |
| read_at | timestamptz | yes | null | | Null means unread |
| created_at | timestamptz | no | now() | | |

### workflows

| Column | Type | Null | Default | Key | Notes |
| --- | --- | --- | --- | --- | --- |
| id | uuid | no | gen_random_uuid() | PK | |
| name | varchar(160) | no | | | |
| description | text | yes | null | | |
| execution_order | integer | no | 0 | | Ascending |
| is_active | boolean | no | false | | |
| from_status | varchar(20) | yes | null | check status values | |
| to_status | varchar(20) | yes | null | check status values | |
| trigger_status | varchar(20) | yes | null | check status values | |
| condition_priority | varchar(10) | yes | null | check priority values | |
| condition_created_before_hours | integer | yes | null | | |
| assign_to_id | uuid | yes | null | FK users.id restrict | Agent target |
| send_notification | boolean | no | false | | |
| created_at, updated_at | timestamptz | no | now() | | |
| deleted_at | timestamptz | yes | null | | |

### workflow_executions

| Column | Type | Null | Default | Key | Notes |
| --- | --- | --- | --- | --- | --- |
| id | uuid | no | gen_random_uuid() | PK | |
| workflow_id | uuid | yes | null | FK workflows.id set null | Archive keeps the row |
| workflow_name | varchar(160) | no | | | Snapshot |
| ticket_id | uuid | no | | FK tickets.id cascade | |
| event | varchar(40) | no | | | ticket.created or ticket.status_changed |
| matched | boolean | no | | | |
| actions | jsonb | yes | null | | Small, fixed keys |
| result | varchar(20) | no | | | applied, skipped, failed |
| error | text | yes | null | | |
| created_at | timestamptz | no | now() | | |

### audit_logs

| Column | Type | Null | Default | Key | Notes |
| --- | --- | --- | --- | --- | --- |
| id | uuid | no | gen_random_uuid() | PK | |
| actor_user_id | uuid | yes | null | FK users.id set null | Null for failed login |
| action | varchar(80) | no | | | Example: ticket.status_changed |
| entity_type | varchar(40) | no | | | |
| entity_id | uuid | yes | null | | |
| metadata | jsonb | yes | null | | No secrets |
| ip_address | varchar(45) | yes | null | | |
| user_agent | text | yes | null | | |
| created_at | timestamptz | no | now() | | Append-only |

## 6.4 Ticket State Machine

States: Open, Acknowledged, In Progress, Pending, Fixed, Done. Done is terminal.

| From | To | Actor | Guard | Effect |
| --- | --- | --- | --- | --- |
| Open | Acknowledged | Head of Division of destination division, or Admin | Opens ticket detail | Set acknowledged_at |
| Acknowledged | In Progress | Head of Division of destination division, or Admin | Assigns an Agent in the same division | Set assignee, notify Agent and creator |
| In Progress | Pending | Assigned Agent, Head of Division, or Admin | Estimate, range, and reason supplied | Set pending fields and pending_at, notify creator |
| Pending | In Progress | Assigned Agent, Head of Division, or Admin | Resume | Keep pending fields for history; status only |
| In Progress | Fixed | Assigned Agent, Head of Division, or Admin | Work complete | Set fixed_at, notify creator |
| Fixed | Done | Ticket creator | Confirms Yes | Set done_at, notify assignee and division lead |
| Fixed | In Progress | Ticket creator | Confirms No | Clear fixed_at, notify assignee and division lead |
| any | same | system | Idempotent request | Return current state, no audit duplicate |

Every other move returns `422 INVALID_TRANSITION`. Admin has all permissions and may perform ticket actions; the state machine still rejects illegal moves. `[ASSUMED Q-24]` Admin is a superuser for ticket actions; the UI shows only legal actions.

## 6.5 Ticket Code Generation

The code is `TKT-YYYYMMDD-NNNN`, where the date is the `Asia/Jakarta` calendar day and NNNN is a four-digit daily sequence.

~~~sql
INSERT INTO ticket_code_counters (day, last_number)
VALUES ($1, 1)
ON CONFLICT (day)
DO UPDATE SET last_number = ticket_code_counters.last_number + 1, updated_at = now()
RETURNING last_number;
~~~

The counter increment and the ticket insert run in one transaction. The unique constraint on `tickets.ticket_code` is the final guard; a conflict retries once with a new number. No count-and-add query is allowed because it races under concurrent creation.

## 6.6 Indexes

| Table | Index | Purpose |
| --- | --- | --- |
| users | partial unique username, email where deleted_at is null | Duplicate checks and login |
| roles | partial unique name where deleted_at is null | Role naming |
| sessions | unique token_hash; user_id; expires_at | Session lookup and cleanup |
| password_reset_tokens | unique token_hash; user_id | Reset validation |
| tickets | unique ticket_code; status; destination_division_id; created_by_id; assignee_id; created_at desc; deleted_at | List, scope, sort, monitoring |
| ticket_comments | ticket_id, created_at | Detail timeline |
| ticket_attachments | ticket_id | Detail and download |
| notifications | user_id, read_at, created_at desc | Unread count and list |
| workflow_executions | workflow_id; ticket_id; created_at | Audit and debugging |
| audit_logs | created_at desc; actor_user_id; action | Audit filters |
| tickets | GIN trigram on title and ticket_code | Search |

Enable `pg_trgm` in the first migration: `CREATE EXTENSION IF NOT EXISTS pg_trgm;`.

## 6.7 Migrations and Seeding

- Generate: `bun run --cwd apps/api db:generate`.
- Apply: `bun run --cwd apps/api db:migrate`.
- Seed: `bun run --cwd apps/api db:seed` with `SEED_PROFILE=dev|qa`.
- The migration runner resolves `apps/api/drizzle` relative to the API package, never an absolute host path, and reads `DATABASE_URL` from the environment.
- No schema change runs as a raw `.sql` file outside the migration ledger.
- Seeds are idempotent and version-controlled. The dev seed creates the admin, roles, permissions, divisions, projects, and categories. The QA seed adds representative tickets for each status.
- The reset endpoint truncates data tables, runs pending migrations, and applies the selected seed. It is absent in production.