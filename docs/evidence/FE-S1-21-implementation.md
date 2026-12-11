# FE-S1-21: Pending and resume

Branch: feat/FE-S1-21-pending-resume. Base: origin/dev. Assignee: Azis.

## Scope

AC-21.01 to AC-21.04, on the ticket detail screen. Endpoints: `POST /tickets/:id/pending`, `POST /tickets/:id/resume` (spec 6.9, 6.10).

- Pending is enabled only for In Progress tickets and opens a form: estimate (positive integer), range (Hours, Days, Weeks), reason (3 to 1000 characters).
- Lanjutkan is enabled only for Pending tickets and runs without a confirmation step.
- Estimate and reason are shown while the status is Pending.
- Controls follow the same access rule as Fixed: Admin, Head of the destination division, or the assigned Agent, with `ticket.update`.

## Open points

- No mockup was used. The modal layout and its copy follow existing components and need confirmation.
- The acceptance criteria file lists titles only for AC-21.

## Tests

Unit: `features/ticket-pending/rules.test.ts`. Browser: `e2e/fe-21.spec.ts`. Live: `e2e/live/fe-21.live.ts` (uses the FE-22 fixture repository).

## Live verification

Run after rebasing on dev with BE-S1-21: `bun run --cwd apps/web test:e2e:live fe-21.live.ts`, 1 passed. Pending and resume ran against the real API and database; status, audit entry, and `ticket_pending` notification were checked. Screenshot: `FE-S1-21-live.png`.
