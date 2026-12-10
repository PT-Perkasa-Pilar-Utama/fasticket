# FE-S1-16: Ticket-code monitoring

Date: 10 December 2026. Scope: AC-16.01-05. Owner-authorized canonical numbering replaces the original BA numbering (comments US-19 -> US-20, Fixed US-21 -> US-22, confirmation US-22 -> US-23).

Each feature branch starts directly from origin/dev aaa412c; no sibling FE branch is an ancestor. Runtime dependency: BE PR #31 (code monitoring) and the existing dashboard BE dependency #20. No BE source, migrations, demo runtime or original design archives are introduced. Full deployment DoD remains pending those BE merges and Tech Lead review.

## Visual and copy baseline

Supplied Figma PNG exports: US 16.png. Existing Source Sans 3, JetBrains Mono, 8px panel/modal radius, thin #dbe2ef borders and shared controls are reused. Wording follows the supplied Figma, including Search ticket, Check Ticket Status, Ticket ID, Title Status, Cancel and Check. The owner requested Check according to the BA on 10 December 2026, overriding the Create label in the Figma export. Check performs a lookup GET only. Missing/out-of-scope uses the same real API message rather than exposing existence.

## Verification

5 scoped browser scenarios passed. Fixtures cover UI boundaries and errors. Workspace typecheck, 131 unit/API/shared/web tests and production build passed on each branch. Official Biome 2.6.10 WASM checks use repository configuration with zero lint errors and formatting differences. The Windows native executable restriction is reported separately from CI.

A combined real API/PostgreSQL 17 run passed four live scenarios with no page.route HTTP fixtures. The unmodified runner output is stored here (stats.expected=4, four tests; no manual filtering). Its monitoring case proves owner lookup normalization, no acknowledgement side effect, and identical missing/unauthorized errors.

The local integration checkout is afbb66cbf7bfe209195646275e8d5f7353db39a4 (BE baseline 6b641e9 normally merged with dev aaa412c) with all four FE feature folders overlaid. This is not a claim the BE prerequisites are in dev. Feature and live fixture SHA-256 values match the tested files under LF normalization; the combined detail host contains the three independent mounts. Read the result checkout metadata for exact provenance.

Reproduce with a disposable checkout containing that BE baseline, current dev and the four FE changes, then run: `bun apps/web/e2e/live/run.ts fe-16.live.ts fe-20.live.ts fe-22.live.ts fe-23.live.ts`. The existing runner owns and removes its isolated Compose database resources.

Evidence: FE-S1-16-live.png, FE-S1-16-live-result.json, FE-S1-16-sources.json and scoped UI screenshot(s) beside this document.

## Independent merge verification

All four current branches were merged sequentially on a detached dev checkout without conflicts. Comments mounts through ticket-detail/panels.tsx, Fixed owns its heading import, and completion mounts through ticket-detail/completion; sibling FE branch ancestry remains absent.

## BA button wording correction

The submit label is now Check, as explicitly requested by the frontend owner. The five scoped UI scenarios were rerun and the modal screenshot refreshed. The original live report, live screenshot and source hashes remain evidence for the pre-copy-change revision; only the button label and matching test selectors changed afterward. API behavior is unchanged.
