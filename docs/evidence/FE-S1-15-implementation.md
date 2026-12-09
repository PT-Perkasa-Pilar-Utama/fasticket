# FE-S1-15: Scoped dashboard

Date: 2026-12-09. Branch: `feat/FE-S1-15-dashboard`. Base: `origin/dev` at `dd9b6c8`. Reviewer: aryanibos. Assignee: Derrr805. Status: open for review, not marked done or merged.

## Scope and behaviour

AC-15.01, AC-15.02, AC-15.03, AC-15.04.

The protected homepage displays the API total, all six status counts, division breakdown and up to ten recent tickets. A recent-ticket button opens the BA-required code-titled modal using a fresh scoped detail request. Loading, retry, empty and responsive states are included. The API determines scope; the FE does not recompute organization-wide totals.

Endpoints under /api/v1: GET /dashboard, GET /tickets/:id (modal).

## Evidence

A real User owns twelve seeded tickets. The UI total is 12, Open is 11, In Progress is 1 and exactly ten recent rows are displayed. API division totals are checked against that same scope. The detail modal reads its body through the real ticket endpoint. An unrelated User sees zero tickets.

- [Live screenshot](FE-S1-15-live.png)
- [Card-specific live result](FE-S1-15-live-result.json)
- Boundary browser tests: `apps/web/e2e/fe-15.spec.ts` (2 scenarios).
- Live browser test and guarded fixture repository: `apps/web/e2e/live/fe-15.live.ts`, `fe-15.repository.ts`.

Live verification uses production routes, services, repositories, HttpOnly cookie sessions and PostgreSQL 17; there is no page.route HTTP stub in the live flow. Database fixtures are restricted to the exact isolated test database and resource cleanup remains invocation-owned under the existing Docker lock. No demo runtime is included in this branch.

The tested backend is `origin/feat/BE-S1-15-dashboard-reporting` at `eb0ab91`, which contains BE-S1-08 through BE-S1-15, locally merged with dev. Four FE changes are overlaid in a disposable integration checkout. The feature branch itself contains FE changes only and builds against dev. These BE endpoints still need to be merged into dev before this feature works there; the API tracker is not falsely marked OK by this FE card.

## Visual baseline

Supplied PNG/SVG exports for US 15, plus the Detail Tickets or Dashboard reference as applicable. Existing Source Sans 3 and JetBrains Mono fonts are reused. Detail/panel borders use #dbe2ef and 8px radius; dropdown inset follows the shared control CSS. Desktop evidence is 1440 by 939 CSS pixels; responsive boundary tests use 390 by 844 where applicable. Server values replace the static design examples.

## Verification and reproduction

1. On the standalone branch: `bun install --frozen-lockfile`, `bun run typecheck`, `bun run test`, `bun run build`.
2. From apps/web: `bun run test:e2e -- e2e/fe-15.spec.ts` with one headless Chrome worker.
3. For live proof, use a disposable checkout containing the BE baseline above, latest dev and this FE branch, then run `bun run --cwd apps/web test:e2e:live`. The existing runner creates PostgreSQL, migrates/seeds, runs live tests and removes only its own Compose resources. Install Chrome and Docker first. The CLI resolver supports both normal and hoisted Bun installs.
4. The live reporter now records the actual checkout HEAD and working-tree state instead of a historical hardcoded baseline. The identical harness portability/provenance fix is included in each independent card; it changes no application behaviour.

Windows Application Control blocks the native Biome executable in this environment. Official Biome WASM 2.6.10 uses the repository configuration for lint and formatting verification; this is not a claim that the native combined check command ran successfully.

## Boundaries and remaining dependencies

The supplied Figma export omits the Fixed summary card; the BA explicitly requires all six statuses, so Fixed is included. The BA calls for a Search Tickets field while the design shows a button; the BA field is implemented. User approval on 2026-12-09 limits this iteration to filtering the ten displayed Recent Tickets; full ticket-code monitoring remains FE-S1-16. The welcome subtitle follows the supplied Dashboard export verbatim even though it mentions roles.

Final local gates: workspace typecheck, live-spec TypeScript check, 59 unit/API tests and production build passed. Biome WASM reports zero lint errors and zero formatting differences. US 15 also passed the full 20-scenario existing/browser suite after updating the homepage session-guard assertions.
