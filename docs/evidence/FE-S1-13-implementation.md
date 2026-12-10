# FE-S1-13: Ticket assignment control

Branch: feat/FE-S1-13-ticket-assign. Base: origin/dev. Assignee: Azis.

## Scope and behaviour

AC-13.01, AC-13.02.

The Assign Member panel lives in the ticket detail page. It is discovered by the existing `features/*/ticket-panel.tsx` glob, so no shared detail file changes. Only Admin or the Head of Division of the destination division with `ticket.assign_member` sees the panel; Agent, User, and the Head of another division do not.

The member dropdown lists the active Agents of the destination division. The list comes from `GET /api/v1/users?divisionId=` and is narrowed to active users with the Agent role in `rules.ts`. The control is disabled unless the ticket is Acknowledged or In Progress, matching the state guard in `POST /api/v1/tickets/:id/assign`. A successful assignment merges the returned ticket into the detail cache, so the status shows In Progress (AC-13.02), and refreshes the ticket and dashboard caches.

Endpoints under /api/v1: `POST /tickets/:id/assign`, `GET /users`.

## Open point for the Tech Lead

The API spec defines no endpoint that lists assignable Agents. The panel reuses `GET /users`, which the spec marks Admin only; the dev seed gives `user.read` to Head of Division, so it works there. A role without `user.read` sees "Daftar member gagal dimuat." and cannot assign. If a dedicated operation is added, only `listAgents` in `api.ts` changes.

The success message "Member was Assigned" is not in the BA text and is tagged `[COPY-TBD Q-NN]` in `state.ts`.

## Tests

Unit: `features/ticket-assign/assign.test.ts` (who can assign, member list, assignable statuses).
Boundary browser: `apps/web/e2e/fe-13.spec.ts`.
Live: `apps/web/e2e/live/fe-13.live.ts` with `fe-13.repository.ts`, against PostgreSQL and the real routes and services with HttpOnly cookie sessions; no `page.route` stub in the live flow.

The live flow assigns an Agent as the destination Head of Division, then checks in the database: status In Progress, assignee set, audits `ticket.assigned` and `ticket.status_changed`, and notifications for the Agent and the creator. It also proves the dropdown excludes an Agent of another division and a plain User, the API answers 422 for a foreign Agent, and Agent, User, and the Head of another division get no panel and a 403 from the API.

## Reproduction

`bun install --frozen-lockfile`, `bun run typecheck`, `bun run lint`, `bun run --cwd apps/web test`.
Boundary: `bun run --cwd apps/web test:e2e -- e2e/fe-13.spec.ts`.
Live: `bun run --cwd apps/web test:e2e:live fe-13.live.ts` (needs Docker and Chrome). The run writes `FE-S1-13-live.png` and `FE-S1-13-live-result.json` in this folder.
