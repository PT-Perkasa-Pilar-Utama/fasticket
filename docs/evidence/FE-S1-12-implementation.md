# FE-S1-12: Ticket priority control

Date: 2026-12-09. Branch: `feat/FE-S1-12-ticket-priority`. Base: `origin/dev` at `dd9b6c8`. Reviewer: aryanibos. Assignee: Derrr805. Status: open for review, not marked done or merged.

## Scope and behaviour

AC-12.01, AC-12.02.

The control renders the priority returned by the server, including Medium for a new ticket, rather than inventing a client default. Only Admin or the destination Head of Division with ticket.set_priority sees an editable dropdown. Done tickets cannot be edited. The action saves through Eden and refreshes ticket/dashboard caches. Agent and User views remain read-only.

Endpoints under /api/v1: GET /tickets/:id, POST /tickets/:id/priority.

## Evidence

The destination lead selects High and saves it through the real priority endpoint. PostgreSQL priority and ticket.priority_changed audit are checked. A creator User sees a read-only value; a direct unauthorized POST returns 403 without changing the persisted High priority.

- [Live screenshot](FE-S1-12-live.png)
- [Card-specific live result](FE-S1-12-live-result.json)
- Boundary browser tests: `apps/web/e2e/fe-12.spec.ts` (3 scenarios).
- Live browser test and guarded fixture repository: `apps/web/e2e/live/fe-12.live.ts`, `fe-12.repository.ts`.

Live verification uses production routes, services, repositories, HttpOnly cookie sessions and PostgreSQL 17; there is no page.route HTTP stub in the live flow. Database fixtures are restricted to the exact isolated test database and resource cleanup remains invocation-owned under the existing Docker lock. No demo runtime is included in this branch.

The tested backend is `origin/feat/BE-S1-15-dashboard-reporting` at `eb0ab91`, which contains BE-S1-08 through BE-S1-15, locally merged with dev. Four FE changes are overlaid in a disposable integration checkout. The feature branch itself contains FE changes only and builds against dev. These BE endpoints still need to be merged into dev before this feature works there; the API tracker is not falsely marked OK by this FE card.

## Visual baseline

Supplied PNG/SVG exports for US 12, plus the Detail Tickets or Dashboard reference as applicable. Existing Source Sans 3 and JetBrains Mono fonts are reused. Detail/panel borders use #dbe2ef and 8px radius; dropdown inset follows the shared control CSS. Desktop evidence is 1440 by 939 CSS pixels; responsive boundary tests use 390 by 844 where applicable. Server values replace the static design examples.

## Verification and reproduction

1. On the standalone branch: `bun install --frozen-lockfile`, `bun run typecheck`, `bun run test`, `bun run build`.
2. From apps/web: `bun run test:e2e -- e2e/fe-12.spec.ts` with one headless Chrome worker.
3. For live proof, use a disposable checkout containing the BE baseline above, latest dev and this FE branch, then run `bun run --cwd apps/web test:e2e:live`. The existing runner creates PostgreSQL, migrates/seeds, runs live tests and removes only its own Compose resources. Install Chrome and Docker first. The CLI resolver supports both normal and hoisted Bun installs.
4. The live reporter now records the actual checkout HEAD and working-tree state instead of a historical hardcoded baseline. The identical harness portability/provenance fix is included in each independent card; it changes no application behaviour.

Windows Application Control blocks the native Biome executable in this environment. Official Biome WASM 2.6.10 uses the repository configuration for lint and formatting verification; this is not a claim that the native combined check command ran successfully.

## Boundaries and remaining dependencies

The standalone /tickets/:id/priority route permits review on this branch without FE-S1-11. Its ticket-panel.tsx export is discovered by the detail route when FE-S1-11 is merged. No import or branch ancestry depends on FE-S1-11. [COPY-TBD Q-35] The BA specifies the priority label change but no success-toast wording; Priority was Updated follows the existing feedback style and awaits TL copy review.

Final local gates: workspace typecheck, live-spec TypeScript check, 59 unit/API tests and production build passed. Biome WASM reports zero lint errors and zero formatting differences. US 15 also passed the full 20-scenario existing/browser suite after updating the homepage session-guard assertions.
