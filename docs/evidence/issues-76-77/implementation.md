# Issues #76 and #77 (FE portions B1/B2)

15 December 2026. Added to the existing PR #75 at the owner's request because it was still open. The PR also contains the previously verified #73/#74 fixes. This is frontend maintenance of FE-S1-00 and FE-S1-15 (AC-15.01); issue #76 defines the additional shared-pagination acceptance criteria.

## Changes

- Pagination renders at most seven numeric buttons, including page 1, the last page and a five-page window near the active page. Noninteractive ellipses mark omitted ranges. The window uses constant bounded work rather than allocating one item per page. Previous/next, aria-current, existing labels and record summaries are retained. Navigation wraps within its container on narrow screens. Existing consumers keep importing Pagination from components/ui.
- Topbar initials come from the first two whitespace-separated words of the signed-in actor's name. Single-word names use one initial; blank or unavailable names show ?. Unicode code points are preserved and initials are uppercased.
- Ticket by Division retains its existing empty-state copy without an axis when byDivision is empty. Populated charts retain their existing scale and meter values.
- No API, permission, reset-state endpoint or demo runtime changes. **B3 of #77 remains BE work; this PR does not close the whole issue.**

## Verification

- Workspace typecheck and a temporary TypeScript configuration covering the changed E2E files passed.
- All 237 unit/API tests passed: 5 shared, 152 API, 80 web (including 7 pagination and 9 initials cases). Production build passed.
- 11 scoped browser cases passed (scoped-e2e.json). Eight cases exercise actual list navigation across 84 pages on tickets/users/roles/audit at 1440px and 390px: last-page jump, disabled boundaries, previous, nearby pages, first-page jump, next, seven numeric buttons, ellipsis and absence of horizontal document/navigation overflow. Two verify signed-in initials and blank-name fallback. One checks empty and populated division charts.
- Full browser suite: **162 passed, 2 existing failures**, no flaky tests (full-e2e.json). The failures are the same FE13 strict-alert locator cases already reproduced on untouched dev bce9ced: server refusal and member-list load error. An unmocked comment request adds a second alert. See ../issues-73-74/baseline-fe13.json. These failures are outside this presentation fix.
- The full report preceded a metadata-only correction of the chart test's AC title from AC-15.02 (Recent Tickets) to AC-15.01 (Dashboard). Final scoped evidence was rerun with the corrected title; no behavior changed.
- Official Biome 2.6.10 WASM audit: 435 supported source files, zero errors or format differences, four existing unused-variable/parameter warnings in completion/access.ts and ticket-fixed/state.ts. Native Windows Biome emits internal filesystem diagnostics even when its exit code is zero, so a clean native local lint gate is not claimed. Linux CI is reported on PR #75.
- Existing #73/#74 evidence remains historical at its recorded source revisions. Their 13 browser regressions also passed in this full run. Their real API/PostgreSQL role verification remains in ../issues-73-74/role-live.json; no backend contract changed here.

## Reproduction

From the source commit recorded in sources.json:

1. bun install --frozen-lockfile --linker hoisted
2. bun run typecheck
3. bun run test
4. bun run build
5. bun run --cwd apps/web test:e2e issues-76.spec.ts issues-77.spec.ts
6. bun run --cwd apps/web test:e2e (expect the two documented baseline failures)

Browser cases use HTTP fixtures with synthetic data and real UI interactions; they do not claim new live API/database coverage. Playwright uses one Chrome worker and stops its owned server. Screenshots show each list at both widths and empty/populated charts. Unrelated historical screenshots overwritten by the full suite were restored. sources.json records the tested source commit and hashes; raw reports are copied without modification.
