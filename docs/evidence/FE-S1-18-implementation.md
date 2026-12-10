# FE-S1-18: Audit trail screen

Branch: feat/FE-S1-18-audit-screen. Base: origin/dev. Assignee: Azis.

## Scope and behaviour

AC-18.01, AC-18.02, AC-18.03, AC-18.04.

Read-only screen at `/audit` with date range and actor filters and server-side pagination of ten entries per page, newest first. Each entry shows date and time, actor (a dash when the entry has no actor, such as a failed login), action, entity type with its id, and IP address. Dates use ISO format in Asia/Jakarta (`[ASSUMED Q-23, Q-24]`).

The actor filter lists the users returned by `GET /users`, which an Admin may read. Users archived since they acted do not appear in that list, although their entries still show in the table.

Endpoints under /api/v1: `GET /audit`, `GET /users`.

## Access

The API checks the Admin role directly because the permission matrix has no audit key (`[ASSUMED Q-28]`). The page repeats that check, so any other role sees "Anda tidak memiliki akses.". The menu entry cannot test a role, so it uses the permission `role.assign_permission`, which the dev seed gives to Admin only. This is a workaround until the Tech Lead settles Q-28; a custom role that receives that permission sees the menu entry and the page refuses it.

## Open points for the Tech Lead

- Q-28: an `audit.read` permission key would let the menu and the API use the same rule.
- Copy tagged `[COPY-TBD Q-NN]`: page subtitle, inverted date range message, and the actor list error.
- No audit mockup was supplied; the layout follows the other list screens.

## Tests

Unit: `features/audit/audit.test.ts` (access, timestamp format, query building, date range).
Boundary browser: `apps/web/e2e/fe-18.spec.ts`.
Live: `apps/web/e2e/live/fe-18.live.ts` with `fe-18.repository.ts`, against PostgreSQL with the real routes and services and no `page.route` stub. Two Admin users create divisions through the API; the database shows `division.created` for the new entity (AC-18.04); the screen lists those entries newest first with pagination, narrows by date range and by actor, and Head of Division and User are refused by the screen and by the API with a 403.

## Reproduction

`bun install --frozen-lockfile`, `bun run typecheck`, `bun run lint`, `bun run --cwd apps/web test`.
Boundary: `bun run --cwd apps/web test:e2e -- e2e/fe-18.spec.ts`.
Live: `bun run --cwd apps/web test:e2e:live fe-18.live.ts` (needs Docker and Chrome). The run writes `FE-S1-18-live.png` and `FE-S1-18-live-result.json` in this folder.
