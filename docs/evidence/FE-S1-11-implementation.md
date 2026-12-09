# FE-S1-11: Ticket detail and acknowledge

Date: 2026-12-09. Branch: `feat/FE-S1-11-ticket-detail`. Base: `origin/dev` at `dd9b6c8`. Reviewer: aryanibos. Assignee: Derrr805. Status: open for review, not marked done or merged.

## Scope and behaviour

AC-11.01, AC-11.02, AC-11.03, AC-11.04, AC-11.10.

The /tickets/:id route reads scoped detail, renders category/project/creator/assignee/priority, and acknowledges an Open ticket only for the destination Head of Division or authorized Admin. Successful acknowledgement invalidates ticket lists and dashboard counts. An assigned Agent and the creator can read detail without acknowledgement. Inaccessible rows display the service error without the ticket body.

Endpoints under /api/v1: GET /tickets/:id, POST /tickets/:id/acknowledge, GET /attachments/:id.

## Evidence

Creator reads both a New Email Creation ticket without a project and a Project Issue ticket. The destination lead changes Open to Acknowledged through the real action endpoint; PostgreSQL acknowledged_at and ticket.status_changed audit are checked. Agent access and out-of-scope denial run with real cookie sessions.

- [Live screenshot](FE-S1-11-live.png)
- [Card-specific live result](FE-S1-11-live-result.json)
- Boundary browser tests: `apps/web/e2e/fe-11.spec.ts` (4 scenarios).
- Live browser test and guarded fixture repository: `apps/web/e2e/live/fe-11.live.ts`, `fe-11.repository.ts`.

Live verification uses production routes, services, repositories, HttpOnly cookie sessions and PostgreSQL 17; there is no page.route HTTP stub in the live flow. Database fixtures are restricted to the exact isolated test database and resource cleanup remains invocation-owned under the existing Docker lock. No demo runtime is included in this branch.

The tested backend is `origin/feat/BE-S1-15-dashboard-reporting` at `eb0ab91`, which contains BE-S1-08 through BE-S1-15, locally merged with dev. Four FE changes are overlaid in a disposable integration checkout. The feature branch itself contains FE changes only and builds against dev. These BE endpoints still need to be merged into dev before this feature works there; the API tracker is not falsely marked OK by this FE card.

## Visual baseline

Supplied PNG/SVG exports for US 11, plus the Detail Tickets or Dashboard reference as applicable. Existing Source Sans 3 and JetBrains Mono fonts are reused. Detail/panel borders use #dbe2ef and 8px radius; dropdown inset follows the shared control CSS. Desktop evidence is 1440 by 939 CSS pixels; responsive boundary tests use 390 by 844 where applicable. Server values replace the static design examples.

## Verification and reproduction

1. On the standalone branch: `bun install --frozen-lockfile`, `bun run typecheck`, `bun run test`, `bun run build`.
2. From apps/web: `bun run test:e2e -- e2e/fe-11.spec.ts` with one headless Chrome worker.
3. For live proof, use a disposable checkout containing the BE baseline above, latest dev and this FE branch, then run `bun run --cwd apps/web test:e2e:live`. The existing runner creates PostgreSQL, migrates/seeds, runs live tests and removes only its own Compose resources. Install Chrome and Docker first. The CLI resolver supports both normal and hoisted Bun installs.
4. The live reporter now records the actual checkout HEAD and working-tree state instead of a historical hardcoded baseline. The identical harness portability/provenance fix is included in each independent card; it changes no application behaviour.

Windows Application Control blocks the native Biome executable in this environment. Official Biome WASM 2.6.10 uses the repository configuration for lint and formatting verification; this is not a claim that the native combined check command ran successfully.

## Boundaries and remaining dependencies

Attachment previews/downloads are implemented with the authenticated Eden client and a binary response parser, and exercised by the boundary browser test. The BE detail response currently omits attachment metadata, so live attachment UI proof remains blocked by the contract proposal linked below. Comment submission, assignment, Pending/resume, Fixed and Done actions belong to FE-S1-20/13/21/22/23. Their controls are disabled until those owning features are integrated; this PR does not claim those operations are complete.

See the [attachment contract proposal](../api-specs/FE-S1-11-attachment-contract.md).

Final local gates: workspace typecheck, live-spec TypeScript check, 59 unit/API tests and production build passed. Biome WASM reports zero lint errors and zero formatting differences. US 15 also passed the full 20-scenario existing/browser suite after updating the homepage session-guard assertions.
