# FE-S1-14: Notification panel

Date: 2026-12-09. Branch: `feat/FE-S1-14-notifications`. Base: `origin/dev` at `dd9b6c8`. Reviewer: aryanibos. Assignee: Derrr805. Status: open for review, not marked done or merged.

## Scope and behaviour

AC-14.01, AC-14.02.

A header bell shows the server unread count, polls every 30 seconds and refetches on focus. The accessible Kobalte panel lists paginated personal notifications, marks all read on open, and marks an item read before navigating to its ticket. Loading, empty, error/retry, read failure, Escape and focus return are supported. No notification data or count is invented by the FE.

Endpoints under /api/v1: GET /notifications, GET /notifications/unread-count, POST /notifications/read-all, POST /notifications/:id/read.

## Evidence

Two incoming notifications are read through the production API with a Head of Division session. Opening the panel clears the persisted unread count. A separate creator sees its pending notification and cannot see the lead notifications. Creating a ticket through the real multipart API produces a new notification that the lead receives in the UI. The pending notification is a database fixture: generation of pending events is owned by the future BE pending action.

- [Live screenshot](FE-S1-14-live.png)
- [Card-specific live result](FE-S1-14-live-result.json)
- Boundary browser tests: `apps/web/e2e/fe-14.spec.ts` (2 scenarios).
- Live browser test and guarded fixture repository: `apps/web/e2e/live/fe-14.live.ts`, `fe-14.repository.ts`.

Live verification uses production routes, services, repositories, HttpOnly cookie sessions and PostgreSQL 17; there is no page.route HTTP stub in the live flow. Database fixtures are restricted to the exact isolated test database and resource cleanup remains invocation-owned under the existing Docker lock. No demo runtime is included in this branch.

The tested backend is `origin/feat/BE-S1-15-dashboard-reporting` at `eb0ab91`, which contains BE-S1-08 through BE-S1-15, locally merged with dev. Four FE changes are overlaid in a disposable integration checkout. The feature branch itself contains FE changes only and builds against dev. These BE endpoints still need to be merged into dev before this feature works there; the API tracker is not falsely marked OK by this FE card.

## Visual baseline

Supplied PNG/SVG exports for US 14, plus the Detail Tickets or Dashboard reference as applicable. Existing Source Sans 3 and JetBrains Mono fonts are reused. Detail/panel borders use #dbe2ef and 8px radius; dropdown inset follows the shared control CSS. Desktop evidence is 1440 by 939 CSS pixels; responsive boundary tests use 390 by 844 where applicable. Server values replace the static design examples.

## Verification and reproduction

1. On the standalone branch: `bun install --frozen-lockfile`, `bun run typecheck`, `bun run test`, `bun run build`.
2. From apps/web: `bun run test:e2e -- e2e/fe-14.spec.ts` with one headless Chrome worker.
3. For live proof, use a disposable checkout containing the BE baseline above, latest dev and this FE branch, then run `bun run --cwd apps/web test:e2e:live`. The existing runner creates PostgreSQL, migrates/seeds, runs live tests and removes only its own Compose resources. Install Chrome and Docker first. The CLI resolver supports both normal and hoisted Bun installs.
4. The live reporter now records the actual checkout HEAD and working-tree state instead of a historical hardcoded baseline. The identical harness portability/provenance fix is included in each independent card; it changes no application behaviour.

Windows Application Control blocks the native Biome executable in this environment. Official Biome WASM 2.6.10 uses the repository configuration for lint and formatting verification; this is not a claim that the native combined check command ran successfully.

## Boundaries and remaining dependencies

The notification panel does not import ticket detail. Clicking a ticket uses its canonical /tickets/:id URL, which requires the ticket-detail feature to be present in the deployed integration. The card is independent in source and branch history. Read-all and polling follow the existing Q-22 API decision.

Final local gates: workspace typecheck, live-spec TypeScript check, 59 unit/API tests and production build passed. Biome WASM reports zero lint errors and zero formatting differences. US 15 also passed the full 20-scenario existing/browser suite after updating the homepage session-guard assertions.

## Revised notification icons (9 December 2026)

The information symbol uses an explicit filled dot below its rounded stem; assignment (In Progress), Fixed and Done use a green check. Colors, 36px icon circle, and compact dark timestamp follow the supplied notification reference. Backend title/body copy and real API event types remain unchanged. Two scoped browser scenarios pass, including badge/read-all/navigation, icon geometry/colors, thirty-second polling and Escape dismissal. Typecheck, production build and Biome WASM lint/format pass. Screenshot: FE-S1-14-icons-review.png. These presentation checks use HTTP fixtures; the existing live integration evidence above remains separate.
