# FE-S1-20: Ticket comments and replies

Date: 10 December 2026. Scope: AC-20.01-02. Owner-authorized canonical numbering replaces the original BA numbering (comments US-19 -> US-20, Fixed US-21 -> US-22, confirmation US-22 -> US-23).

Each feature branch starts directly from origin/dev aaa412c; no sibling FE branch is an ancestor. Runtime dependency: BE PR #34 (comments). Default User lacks ticket.update; see the documented access gap below. No BE source, migrations, demo runtime or original design archives are introduced. Full deployment DoD remains pending those BE merges and Tech Lead review.

## Visual and copy baseline

Supplied Figma PNG exports: US 19.png. Existing Source Sans 3, JetBrains Mono, 8px panel/modal radius, thin #dbe2ef borders and shared controls are reused. Wording follows the supplied Figma, including Comments, No comment. and Write a comment.... The inert overflow menu in the static reference is omitted because edit/delete is outside these ACs. Plain text preserves line breaks; no HTML is rendered.

## Verification

2 scoped browser scenarios passed. Fixtures cover UI boundaries and errors. Workspace typecheck, 131 unit/API/shared/web tests and production build passed on each branch. Official Biome 2.6.10 WASM checks use repository configuration with zero lint errors and formatting differences. The Windows native executable restriction is reported separately from CI.

A combined real API/PostgreSQL 17 run passed four live scenarios with no page.route HTTP fixtures. The unmodified runner output is stored here (stats.expected=4, four tests; no manual filtering). Its comments case proves an assigned Agent posts, a creator User with explicitly granted ticket.update replies, two persisted comments/audits exist, and an outsider POST is rejected without inserting a row.

The local integration checkout is afbb66cbf7bfe209195646275e8d5f7353db39a4 (BE baseline 6b641e9 normally merged with dev aaa412c) with all four FE feature folders overlaid. This is not a claim the BE prerequisites are in dev. Feature and live fixture SHA-256 values match the tested files under LF normalization; the combined detail host contains the three independent mounts. Read the result checkout metadata for exact provenance.

Reproduce with a disposable checkout containing that BE baseline, current dev and the four FE changes, then run: `bun apps/web/e2e/live/run.ts fe-16.live.ts fe-20.live.ts fe-22.live.ts fe-23.live.ts`. The existing runner owns and removes its isolated Compose database resources.

Evidence: FE-S1-20-live.png, FE-S1-20-live-result.json, FE-S1-20-sources.json and scoped UI screenshot(s) beside this document.

## Accepted contract dependency: creator reply

The canonical AC-20.02 requires User replies, but the current POST endpoint requires ticket.update and the seeded User role has only ticket.read/create. The frontend owner explicitly approved recording this gap and gating FE on actual permissions. A test-only permission grant in the guarded repository proves the permitted User path. Default User is truthfully read-only; unrestricted creator replies are not claimed complete. BE/TL must agree a safe comment-specific authorization contract before enabling default User replies. Granting broad ticket.update in production is not proposed here. See docs/api-specs/FE-S1-20-comment-access.md.

## Independent merge verification

All four current branches were merged sequentially on a detached dev checkout without conflicts. Comments mounts through ticket-detail/panels.tsx, Fixed owns its heading import, and completion mounts through ticket-detail/completion; sibling FE branch ancestry remains absent.
