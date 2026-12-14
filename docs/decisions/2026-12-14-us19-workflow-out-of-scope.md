# US-19 Workflow Management removed from MVP scope

**Date:** 2026-12-14
**Status:** Accepted
**Owner:** Tech Lead
**Supersedes:** the workflow scope in `2026-12-07-spec-workflow.md` and the Workflow section of `2026-12-07-gate-05b-modules.md`

## Decision

US-19 Workflow Management and AC-19.01 to AC-19.12 are removed from the MVP scope. No BE or FE Workflow card is part of Sprint 1. The workflow API endpoints are marked `OUT-OF-SCOPE` in `docs/api-specs/_index.md`. AC-19 evidence is removed from the review workspace; the whole review-design folder is kept outside the repository and is not committed to `dev` or `main`.

## Context

The BA scope was reduced to 23 user stories and 139 acceptance criteria. The implementation tracker still carried the Workflow module, the BE-S1-19 and FE-S1-19 cards, the `/workflows` route, and 12 AC-19 screenshots from an older review run. The Workflow engine was never implemented; the old screenshots show a not-found page, not a delivered feature. Keeping those rows would overstate scope and leave the API tracker with a permanent `TODO`.

## Consequences

- Canonical business scope is 23 user stories and 139 acceptance criteria.
- The board has 47 cards: 23 BE and 24 FE. BE-S1-19 and FE-S1-19 are removed.
- The `workflow.*` permission keys and the `workflow` module name remain reserved in shared constants for a future decision. They are not exposed as delivered features.
- `docs/technical-specs/12-workflow-engine.md` is retained as a design record only and is marked out of scope.
- No workflow endpoint, screen, screenshot, or card claims to be delivered.
- Reintroducing Workflow requires a new user story, new acceptance criteria, a new decision record, and new cards. It must not reuse the removed AC-19 IDs silently.

## Evidence

- `docs/business/user-story.md` has 23 US rows.
- `docs/business/acceptance-criteria.md` has 139 AC rows.
- `docs/task-breakdown/sprint-1.md` has no BE-S1-19 or FE-S1-19 row.
- `docs/api-specs/_index.md` marks all Workflow operations `OUT-OF-SCOPE`.
- The review workspace contains 139 in-scope `AC-*.png` files and no `US-19-workflow/` folder, outside the repository.