# FE-S1-20: Ticket comments and creator replies

10 December 2026. Scope: AC-20.01-02. PR #42 targets dev; no sibling unmerged FE feature is required. The owner authorized FE and local demo corrections and assigned backend changes to the teammate. Demo changes remain local and are excluded from this PR.

## Behavior and design

The authenticated ticket creator with ticket.read now sees the reply composer even without ticket.update. Existing ticket.update access remains available. A reader who is not the creator does not receive the exception. Existing ticket-detail access and server authorization remain authoritative. Rejected submissions retain their draft. Plain-text comments preserve line breaks without rendering HTML. Existing Figma Comments / Write a comment... wording, Source Sans 3 typography, border and radius styling are unchanged.

## Verification

- Workspace and live-fixture typechecks, 143 shared/API/web tests and production build passed. Four new unit tests cover creator, unrelated reader, missing read and existing update access.
- All 89 regular browser scenarios passed; the unmodified report is FE-S1-20-creator-e2e.json. The creator reply scenario uses a User with read/create and no update permission. Fixtures cover successful reply, forbidden error with retained draft, retry and plain-text rendering. An unrelated read-only observer has no composer.
- Both local demo browser scenarios passed, including a real in-memory User reply displayed with User with Ticket as author. Demo is not API evidence and is not published.
- Official Biome 2.6.10 WASM global tracked-source audit: 315 supported files, zero errors, zero warnings and zero format differences. The Windows native executable has the previously observed EUNKNOWN spawn restriction; native Linux CI is reported on the PR.
- One real API/PostgreSQL scenario passed without page.route: an assigned Agent comment and its audit persist; a creator without ticket.update gets the canonical forbidden error, keeps the draft and creates no second comment/audit; an outsider POST is denied. This passing dependency diagnostic does not complete live AC-20.02.

## Backend handoff and evidence provenance

Current development seed gives User ticket.update. Existing permission matrices and the local demo can lack it. The isolated test repository deliberately removes that grant to reproduce the reported account; neither production seed nor BE source is changed. POST comments in BE PR #34 still requires ticket.update. The teammate must implement the safe creator exception and update the canonical contract before read/create-only accounts can reply through the real API. See [authorization handoff](../api-specs/FE-S1-20-comment-access.md). Full live AC-20.02 remains pending; no production completion claim is made.

FE-S1-20-live-result.json is the unmodified successful runner summary; FE-S1-20-current-api-result.json is its full Playwright report. FE-S1-20-live.png shows the actual API denial and retained User draft. FE-S1-20-comments.png shows the fixture-backed reply UI. FE-S1-20-sources.json records exact source/integration/backend revisions and matching LF-normalized hashes. The integration checkout used normal merges with no overlays and was clean before execution. Reproduce on that revision with bun apps/web/e2e/live/run.ts fe-20.live.ts; the runner owns and removes its isolated database resources.

Two earlier failed raw runs are retained as diagnostics: the first exposed the current seed update grant, and the second exposed the API's exact forbidden wording. Both fixture assumptions were corrected before the successful run. Earlier evidence with an artificial User update grant is superseded.
