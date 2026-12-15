# Issues #73 and #74 - dashboard status layout and user role options

15 December 2026. One combined fix branch/PR was explicitly requested by the frontend owner. Cards FE-S1-15 and FE-S1-01; AC-15.01, AC-01.02, AC-01.03, AC-01.05, AC-01.06, AC-01.13. Base: origin/dev bce9cedbb903659fcaab5f247a5961da9cbc121d. Original source fixes: 51eb8e0; final test helper split and live run: 44d12d489ee97e726115bfd5f43107d82a27c6a5. Both commits are ancestors of this PR head.

## Issue #73

Retain seven columns on screens at least 1680 CSS pixels wide. Below that, auto-fit cards with a 200px minimum, capped by available width. Keep the existing narrow/mobile 140px layout at 800px and below. Equal grid row sizes keep card heights and output positions consistent. Status text is a shrinkable span with overflow-wrap:anywhere; icons retain their width. Existing labels, data/API, colors, borders, radii and desktop typography remain intact. The 200px minimum also prevents seven cards from fitting just below the requested breakpoint.

Regression geometry checks label/icon containment and alignment, equal card heights, aligned numbers within each row, exact status labels and absence of horizontal page scrolling. Tested widths: 1280, 1366, 1440, 1536, 1600, 1620, 1680 and 1920, with CSS viewport equivalents for browser zoom 100/125/150 percent (width and height divided by zoom). This tests layout at effective CSS widths; it does not automate the operating-system browser zoom menu. Explicit reference cases: 1366x768, 1440x900 and 1920x900. Existing mobile coverage remains in fe-15.spec.ts.

Before/after screenshots were captured from the dev baseline and fixed branch using synthetic Admin dashboard data: dashboard-before-1366.png, dashboard-before-1920.png, dashboard-after-1366.png, dashboard-after-1440.png and dashboard-after-1920.png.

## Issue #74

The Add User empty option is now Default (User), preserving its empty value and omission of roleId from POST. Edit User omits the empty option entirely and retains the actual current role. Roles are sorted by name (Admin, Agent, Head of Division, User). Other Options callers continue showing their supplied placeholders, and current-option fallback is retained. The exact Default (User) wording is authorized in issue #74; the native select popup direction is unchanged.

Fixture-backed tests assert exact unique option labels, default User response, no blank Edit option, explicit Agent PATCH and retained selection on reopen. A separate real cookie-session/API/PostgreSQL test proves the same behavior, verifies the stored role and user.updated audit, then reloads the page to prove Agent stays selected. No HTTP fixtures are used in the live test and no backend behavior is modified.

Screenshots: roles-before.png, roles-after-add.png, roles-after-edit.png and role-live-edit.png. Native OS dropdown popups are not simulated in screenshots; option lists are asserted directly in the browser.

## Verification and limits

- All 13 issue-specific browser tests passed (scoped-e2e.json). Test helpers were split to follow the function-size standard.
- One real API/PostgreSQL role test passed (role-live.json and unmodified role-live-summary.json). Reproduce on the published source commit with bun install --frozen-lockfile --linker hoisted, then bun apps/web/e2e/live/run.ts issues-74.live.ts. The runner owns/removes its isolated Compose database and lock. No production services or data are used.
- Workspace and live-fixture typechecks passed. All 221 tests passed (5 shared, 152 API, 64 web); production build passed.
- Full browser suite: 151 passed and 2 failed (full-e2e.json). Both failures are existing FE13 strict-locator tests: AC-13.01 shows the server refusal and keeps the status; AC-13.01 explains when the member list cannot be loaded. Each expects one alert but the unmocked comment request produces a second unavailable alert. The same two failures were reproduced on untouched dev bce9ced (10 passed, 2 failed; baseline-fe13.json). Assignment/comment source and those tests are outside this fix.
- Native Windows lint failed with EUNKNOWN/uv_spawn; native format encountered workspace filesystem diagnostics. Official Biome 2.6.10 WASM audited 427 supported source files: zero errors, zero format differences, four existing unused-variable/parameter warnings in completion/access.ts and ticket-fixed/state.ts, and 113 informational diagnostics. Changed source/test files introduce no warnings. Native Linux CI is reported on the PR; a fully green local bun run check is not claimed.
- The full browser run preceded the behavior-preserving split of the geometry helper; final scoped regression was rerun after that split. Live verification ran at committed 44d12d4 with no source edits; the working tree contained only untracked evidence screenshots. sources.json records the nine source/test hashes and report stats. Raw reports are unmodified except baseline JSON transcoding from PowerShell UTF-16 to UTF-8. Unrelated screenshots overwritten by the existing full suite were restored.

No migrations, backend implementation, shared permission changes, original BA/design archives or local demo runtime are included. Review and merge remain with the Tech Lead.
