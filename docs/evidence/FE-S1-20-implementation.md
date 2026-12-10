# FE-S1-20: Ticket comments - Round 1 correction

10 December 2026. Scope: AC-20.01-02. PR #42 targets dev and was synchronized with dev 18be344. Backend ownership stays with the teammate; no BE implementation or demo runtime changes are included in this PR. Full read/create-only creator reply integration remains pending the BE authorization change.

## Review resolution

| Finding | Correction and evidence |
| --- | --- |
| F1 | Shipped canComment requires ticket.update, matching canonical 7.3. Creator identity plus read permission alone never exposes the composer. The regression covers creator and unrelated reader gating. The [decision and merge order](../decisions/2026-12-10-us20-comment-access.md) requires BE #34 endpoints first; enable the creator exception only after supporting API/contract and passing real reply/audit evidence. AC-20.02 is not marked done. |
| F2 | [Reproduction recipe](FE-S1-20-reproduce.md) specifies published FE and BE inputs, exact local tested merge, install/run commands and expected result. Replaying the inputs produces the exact tested tree; the source manifest records that comparison plus matching source hashes. The local merge hash is provenance, not a required remote ref. |
| F3 | Remove both generic fallback guards. Comment endpoint types omit HTTP 204 because both contracts return JSON, so unwrap has a defined result without non-null assertions or dead guards. API errors still flow through the shared client. |
| F4 | Consolidate textarea sizing and resize behavior into one rule: 36px minimum height and no manual resize, preserving focus-within outline and existing Figma border/radius/spacing. |
| F5 | Move the card handoff out of the numbered API spec folder into a dated, indexed decision. Canonical policy remains owned by BE. |
| F6 | Record and index the [owner-selected Figma copy and date presentation](../decisions/2026-12-10-us20-comment-copy.md), including English labels/accessibility names and en-GB/Asia-Jakarta timestamps. Canonical API messages and validation remain Indonesian. |

## Verification

- Workspace and live-fixture typechecks passed. All 145 tests passed: shared 5, API 104, web 36. Production build passed (519 modules).
- All 89 regular browser scenarios passed, sequentially: FE-S1-20-round1-e2e.json contains the full unchanged Playwright report content, transcoded from PowerShell UTF-16 output to UTF-8. It includes an update-permitted User reply, forbidden retry with draft preservation, plain-text/XSS handling, read-only creator and observer gating, list retry, pagination and mobile layout.
- One real API/PostgreSQL scenario passed without HTTP fixtures: Agent comment/audit persists; the creator without ticket.update has no composer; direct creator and outsider POST requests return canonical 403 with no extra comment. The isolated fixture removes User's development-seed update grant to reproduce existing restricted accounts. This is a current-policy diagnostic, not successful read/create-only User reply evidence.
- Both local demo scenarios passed, including a User-authored reply. The demo has a local supported creator predicate and in-memory handler; that override is excluded from the PR and is not live API evidence.
- Official Biome 2.6.10 WASM audit checked all 317 supported tracked source files with zero errors, warnings and formatting differences. Native Windows lint/format commands remain blocked by EUNKNOWN/uv_spawn; native Linux CI is reported on the PR rather than represented as a local pass.
- git diff --check is clean. No backend implementation or shared policy changes relative to current dev, no production permission grants and no secrets introduced.

## Evidence provenance

FE-S1-20-sources.json records FE source e6759927d3e6aeeef76177a454fb4ac225909642, dev input 18be344, unchanged BE #34 input 466198694b017e82d3c2436cc8c9d2762a069712, actual clean local merge 8fe62192e8650561632b9d1a30b395cb41332cd0 and matching replay tree 6232e70f7d333c8fad077918f9eb2948cfe8afb6. No source overlays were used. The reproduction recipe explains how reviewers construct the same tracked tree from the two published inputs.

FE-S1-20-live-result.json is the unmodified runner summary; FE-S1-20-current-api-result.json is its full report. FE-S1-20-live.png shows the actual restricted creator view without a composer. FE-S1-20-comments.png shows the fixture-backed permitted reply. FE-S1-20-creator-e2e.json and the two earlier diagnostic reports are historical pre-review artifacts, superseded for current behavior by the Round 1 report. The current manifest and reports replace earlier creator-composer evidence. Isolated database and lock resources were removed after the final run.

## Remaining delivery condition

Merge BE #34 endpoints before FE #42. Full live AC-20.02 for an account without ticket.update still needs the teammate's safe creator authorization change, updated canonical contract, subsequent FE enablement and new published-dev reply/audit evidence. This PR does not change BE to simulate completion.
