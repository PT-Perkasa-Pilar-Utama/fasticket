# FE-S1-18: Audit trail screen (Record Activity)

Branch: feat/FE-S1-18-audit-screen. Base: origin/dev. Assignee: Azis.

## Scope and behaviour

AC-18.01, AC-18.02, AC-18.03, AC-18.04. Design: `Record.png`.

Read-only screen at `/audit`, seven entries per page, server-side pagination, newest first by default.

- Columns: Activity Type, Username, Date Activity (DD/MM/YYYY), Time Activity (HH:mm:ss (GMT +7)), Actions. Times are shown in Asia/Jakarta (`[ASSUMED Q-23, Q-24]`). An entry without an actor shows a dash.
- Entity, IP address, user agent, record id and metadata appear only in the detail dialog.
- Date Activity filters one day, sent as both `from` and `to`.
- Search accepts an exact username (case-insensitive), sent as `actorId`. Any other keyword shows an empty table with 0 records and does not call `GET /audit`.
- Order (Newest First, Oldest First) is applied by the server.

Endpoints under /api/v1: `GET /audit`, `GET /users`.

## Gap against the design

The design has free-text Search and Sort by. `GET /audit` has no `q` or `sort` parameter (spec 10.2), and doing either in the browser would only act on the current page. Search is limited to an exact username and Sort by is not shown. This is a contract gap that needs a BE change.

Users archived since they acted are not returned by `GET /users`, so their username cannot be searched, although their entries still show in the table.

## Access

The API checks the Admin role directly because the permission matrix has no audit key (`[ASSUMED Q-28]`). The page repeats that check, so any other role sees "Anda tidak memiliki akses.". The menu entry cannot test a role, so it uses the permission `role.assign_permission`, which the dev seed gives to Admin only. This is a workaround until the Tech Lead settles Q-28.

## Open points for the Tech Lead

- Q-28: an `audit.read` permission key would let the menu and the API use the same rule.
- `q` and `sort` on `GET /audit`.

## Tests

Unit: `features/audit/audit.test.ts` (access, labels, timestamp format, username search, query building).
Boundary browser: `apps/web/e2e/fe-18.spec.ts`.
Live: `apps/web/e2e/live/fe-18.live.ts` with `fe-18.repository.ts`, against PostgreSQL with the real routes and services and no `page.route` stub. Two Admin users create divisions through the API; the database shows `division.created` (AC-18.04); the screen lists those entries with pagination and filters them by date and actor; Head of Division and User are refused by the screen and by the API with a 403.

## Reproduction

`bun install --frozen-lockfile`, `bun run typecheck`, `bun run lint`, `bun run --cwd apps/web test`.
Boundary: `bun run --cwd apps/web test:e2e -- e2e/fe-18.spec.ts`.
Live: `bun run --cwd apps/web test:e2e:live fe-18.live.ts` (needs Docker and Chrome). The run writes `FE-S1-18-live.png` and `FE-S1-18-live-result.json` in this folder.
