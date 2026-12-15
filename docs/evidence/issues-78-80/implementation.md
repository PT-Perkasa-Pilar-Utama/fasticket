# User validation and audit issues #78-#80

15 December 2026. One new combined branch/PR was explicitly requested by the frontend owner. Base dev: f9ca55e7e5a6e6b102a6af986f11ed4f9c9b2412. UI source: 0565702; final live-test navigation adjustment and live run: 4af8103. sources.json records exact revisions and file hashes.

## Scope and merge dependency

- Figma validation: DUPLICATE_USERNAME and DUPLICATE_EMAIL map to "Username was already existed" and "Email was already existed" under their respective inputs. The invalid border and aria-invalid/aria-describedby identify the affected control. Only the duplicate field is cleared; other values remain. Non-field failures remain visible.
- Add User displays "Select Role" for the empty option. Omission of roleId still creates User (AC-01.13); Edit retains its actual role.
- #78: owner selected option A. Own Role is disabled with the approved reason, and own profile PATCH omits roleId. Other-user role editing and server session revocation/auditing remain unchanged. This is a UI guard, not a new backend authorization rule; direct API requests retain existing behavior. The optional backend guard was not selected.
- #79: visibleNavigation filters both permissions and available routes before dropping empty groups. Loading sessions render no headings. Direct URL guards are retained.
- #80: FE now uses the owner-approved proposed /api/v1/ticket-options/{categories,divisions,projects} operations with isolated cache keys and paginated option collection. Required failures disable Create; permission denial has a specific message and manual retry. Optional Project failure or loading disables only Project, permitting submission without projectId. FormFooter distinguishes request-in-flight from an unavailable required catalog.
- **Do not merge/deploy before the BE owner implements and verifies the #80 endpoints.** The new operations remain TODO in the tracker. No management-permission fallback, seed permission change or backend implementation is included. Issue #80 remains open. See ../../decisions/2026-12-15-user-form-ticket-options.md and ../../api-specs/06-tickets.md section 6.14.

## Verification

- Workspace and temporary changed-E2E/live-fixture typechecks passed. All 243 tests passed: 5 shared, 152 API, 86 web. Production build passed.
- All 16 issue-specific browser cases passed (scoped-e2e.json): exact inline duplicate copy/geometry/ARIA/invalid border at 1440px and 390px, Select Role, self edit, three sidebar personas at both widths, loading/no-access state, proposed ticket-option wiring, read-only category pagination/filtering, project 403/503/loading, required denial and recovery. These #80 cases use HTTP fixtures; they do not prove missing BE authorization or live integration.
- Full browser run: **178 passed, 2 existing FE13 failures**, no flaky cases (full-e2e.json). The same two strict-alert locator failures are documented and reproduced on untouched dev in ../issues-73-74/baseline-fe13.json. An unmocked comment request contributes the second unavailable alert. No new failures remain.
- **Eight real cookie-session/API/PostgreSQL tests passed** (users-live.json, users-live-summary.json), with no HTTP fixtures. They prove own profile update retains Admin role and a usable session after reload; changing another user's role persists Agent, revokes its sessions, retains the Admin session and audits user.updated; default/explicit role choices, duplicate error mapping, CRUD persistence, deletion guards and access denial remain correct.
- The older live pagination regression now jumps to the visible last-page button before page 15. This removes its assumption that page 15 is initially visible when preceding tests create enough users for 16 pages; its row-count and fixture104 checks remain intact.
- Official Biome 2.6.10 WASM audit: 446 supported source files, zero errors/format differences and four existing unused-variable/parameter warnings outside the changed files. Native Windows lint/format emit internal workspace-filesystem diagnostics even with exit zero; a clean native local gate is not claimed. Linux CI is recorded on the PR.
- Live verification ran on committed 4af8103 with no source overlays, only the untracked evidence folder. The runner owns/removes its isolated PostgreSQL Compose project and exclusive lock. No production services, reset-state endpoint or production database were used.

## Reproduction and screenshots

1. bun install --frozen-lockfile --linker hoisted
2. bun run typecheck; bun run test; bun run build
3. bun run --cwd apps/web test:e2e issues-78.spec.ts issues-79.spec.ts issues-80.spec.ts
4. bun apps/web/e2e/live/run.ts issues-78.live.ts issues-74.live.ts users.live.ts
5. bun run --cwd apps/web test:e2e (two documented existing FE13 failures)

Before screenshots were captured in two passing browser observations on b0b2534, whose apps/web/src tree is identical to merged dev f9ca55e: own Role enabled, duplicate banners and empty sidebar groups. New screenshots cover inline errors at both widths, self-role reason, sidebar personas and optional Project failure; live screenshots show persisted updates. Historical screenshots overwritten by the suites were restored. Raw reports are copied unchanged; live session state/tokens are excluded.
