# FE-S1-16: Ticket-code monitoring (single-search owner correction)

Date: 10 December 2026. Scope: AC-16.01-05. Branch starts directly from dev and is synchronized with dev 4d791cc; no sibling FE branch ancestry. Dashboard BE #20 is now merged. Runtime dependency remains BE #31. No BE implementation, permission, migration or demo runtime is part of this PR.

## Behavior and accepted presentation

The owner explicitly corrected the earlier two-control choice: keep only the right Search ticket button opening the Figma Check Ticket Status modal. The temporary US15 recent-list text filter, its search/setSearch state and unused styles are removed. Recent Tickets still shows the ten returned items and its detail preview works. The FE15 test now checks that the old field is absent, the single monitor trigger works and ten recent tickets remain after closing the monitor. The owner accepted the Figma trigger in place of a literal floating search bar and confirmed the copy policy; see docs/decisions/2026-12-10-us16-monitor-design.md. The BA submit label is Check, including while pending (disabled with aria-busy). Canonical Indonesian validation/API errors remain unchanged. Shared Source Sans 3/JetBrains Mono, borders, icons and 8px radius are preserved.

## Current verification

All 87 E2E scenarios passed with bun run --cwd apps/web test:e2e, including both FE15 scenarios and all five AC-labelled monitoring scenarios. Workspace typecheck, live-fixture TypeScript check, 134 unit/API/shared/web tests and production build passed. Official Biome 2.6.10 WASM reports zero errors, warnings and formatting differences on the changed source/test files. Native local execution is restricted by Windows Application Control; GitHub CI verifies the native checks separately.

A fresh real API/PostgreSQL run passed one scoped monitoring scenario (stats.expected=1, one test; no filtering or editing of the runner output). It proves normalized owner lookup, unchanged Open status after lookup, and identical missing/out-of-scope errors. No page.route HTTP fixtures are used. The live dialog and screenshot now both show Check.

Tested feature source: 288de85bd9fade835044f73f1365ffd86f43e68b. Clean integration checkout: 5fac3ecfd52a44fe4632bc7b4d98d519f0e7cb62, prepared by merging the feature source/current dev into backend integration baseline afbb66cbf7bfe209195646275e8d5f7353db39a4. The local verification merge resolved old backend dashboard differences using the current feature/dev versions of apps/api/package.json, apps/api/src/modules/tickets/dashboard-service.ts and docs/api-specs/_index.md. No backend resolution is part of this FE PR. Pending BE endpoints are not claimed in dev. There were no uncommitted source overlays during the successful run. FE-S1-16-sources.json records LF-normalized SHA-256 values for the feature, dashboard heading/state/styles and its scoped/live tests, all verified equal between the feature and tested integration checkouts. Subsequent changes in this revision contain evidence/documentation only.

Reproduce in a disposable checkout: start at the backend baseline, merge the feature source commit, select the feature/current-dev versions of the three baseline files listed above if conflicts occur, and commit the local integration merge. Install the frozen lockfile, then run bun apps/web/e2e/live/run.ts fe-16.live.ts. The runner owns and removes its isolated PostgreSQL 17 Compose project under its exclusive lock.

## Review resolution

- F1: uses the review's alternative resolution per the latest owner request: retire the temporary US15 search field, remove dead filter state/styles and align FE15 tests with the single Figma monitor action. FE15 and the full suite pass.
- F2: replaced the old four-feature report and pre-copy screenshot/hash manifest with this fresh, clean, single-feature live run and current source provenance.
- F3: corrected the literal persona test title into a template literal, allowing full-suite collection.
- F4: added AC IDs to scoped titles and removed unused imports/fixture parameters; changed-file lint has zero warnings.
- F5: hoisted the typed client, narrowed the GET success contract to exclude create/no-content statuses, removed the redundant result guard, and reused the production Jakarta ticket-day/code helpers in the live repository.
- F6: recorded the owner decision and retained Check during loading; Indonesian API errors follow the contract.
- F7: screenshots are written to Playwright testInfo.outputPath under ignored test-results. Committed evidence is refreshed explicitly after a successful run, outside the test.

The full suite additionally exposed two baseline test assumptions: the logout assertion matched unrelated dashboard alerts, and the ticket-create view assertion expected the obsolete preview modal. Only their assertions were aligned with current behavior; application logout/navigation is unchanged. The view assertion is identical to the correction in PR #45 to avoid conflicting fixes.

Evidence: FE-S1-16-monitor.png, FE-S1-16-live.png, FE-S1-16-live-result.json and FE-S1-16-sources.json. API tracker/full deployment DoD remains pending BE integration and Tech Lead review.
