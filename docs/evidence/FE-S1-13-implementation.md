# FE-S1-13: Ticket assignment control

Branch: feat/FE-S1-13-ticket-assign. Base: origin/dev. Assignee: Azis.

## Scope and behaviour

AC-13.01, AC-13.02.

The Assign Member panel lives in the ticket detail page. It is discovered by the existing `features/*/ticket-panel.tsx` glob, so no shared detail file changes. Only Admin or the Head of Division of the destination division with `ticket.assign_member` sees the panel; Agent, User, and the Head of another division do not.

The member dropdown lists the active Agents of the destination division from `GET /api/v1/tickets/:id/assignees` (API spec section 6.7a). The backend filters active `Agent` users in the destination division, orders them by `name` and `id`, and authorizes via `ticket.assign_member` and destination division scope without requiring `user.read`, returning `TicketAssigneeOption[]` (`{ id, name }`). The control is disabled unless the ticket is Acknowledged or In Progress, matching the state guard in `POST /api/v1/tickets/:id/assign`. A successful assignment merges the returned ticket into the detail cache, so the status shows In Progress (AC-13.02), and refreshes the ticket and dashboard caches.

Endpoints under /api/v1: `GET /tickets/:id/assignees`, `POST /tickets/:id/assign`.

The success message "Member was Assigned" is not in the BA text and is tagged `[COPY-TBD Q-NN]` in `state.ts`.

## Tests

Unit: `features/ticket-assign/assign.test.ts` (role and division assignment authorization, assignable statuses).
Boundary browser: `apps/web/e2e/fe-13.spec.ts` (verifies `GET /tickets/:id/assignees` while `GET /users` returns 403, role/division visibility, status guards, and scoped `.assign-panel` status toast).
Live: `apps/web/e2e/live/fe-13.live.ts` with `fe-13.repository.ts`, against PostgreSQL and the real routes and services with HttpOnly cookie sessions (`user.read` stripped from `Head of Division`); no `page.route` stub in the live flow.

The live flow strips `user.read` from the `Head of Division` role, confirms `GET /api/v1/users` returns 403 for the destination Head of Division, assigns an active destination Agent through `GET /api/v1/tickets/:id/assignees` and `POST /api/v1/tickets/:id/assign`, and inspects PostgreSQL for status `In Progress`, `assignee_id`, audit logs (`ticket.assigned`, `ticket.status_changed`), and `ticket_assigned` notifications for the Agent and the ticket creator. It also proves the dropdown excludes an Agent of another division and a plain User, the API returns 422 for a foreign Agent, and Agent, User, and the Head of another division get no panel and receive 403 from the API.

## Reproduction

`bun install --frozen-lockfile`, `bun run typecheck`, `bun run lint`, `bun run format:check`, `bun run test`, `bun run build`.
Boundary (scoped): `bun run --cwd apps/web test:e2e -- e2e/fe-13.spec.ts`.
Boundary (full): `bun run --cwd apps/web test:e2e`.
Live: `bun run --cwd apps/web test:e2e:live fe-13.live.ts` (needs Docker and Chrome). The run writes `FE-S1-13-live.png` and `FE-S1-13-live-result.json` in this folder.