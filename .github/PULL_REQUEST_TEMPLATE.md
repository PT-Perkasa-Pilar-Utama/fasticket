## Task Reference

- Task ID: <!-- e.g. BE-S1-03 or FE-S1-03 -->
- User Story: <!-- e.g. US-02 -->
- Sprint: <!-- Sprint 1 -->
- AC covered: <!-- e.g. AC-02.01, AC-02.02 -->

## Target Branch

<!-- Usually `dev`. Mark `main` only for release/promotion PRs cut by the Tech Lead. -->

- [ ] dev
- [ ] main (release promotion)

## What Changed

<!-- High-level bullets: what was added, modified, or removed -->

-
-

## Why

<!-- Business or technical reason for this change -->

## How to Test & Verification Evidence

<!-- Steps a reviewer can follow to verify this works, plus live HTTP/DB or Playwright evidence per DoD #5. Reference seed users and sample data when relevant. -->

1.
2.

## Screenshots (frontend changes)

<!-- Before / After. Delete this section if not applicable. -->

---

## Pre-PR Checklist

- [ ] I have read and verified every applicable item in [`docs/code-review-checklist/`](../blob/dev/docs/code-review-checklist/_index.md) and [`docs/coding-standard/`](../blob/dev/docs/coding-standard/_index.md).
- [ ] `bun run typecheck`, `bun run lint`, `bun run format:check`, `bun run test`, and `bun run build` all pass locally.
- [ ] Task deliverables match [`docs/task-breakdown/sprint-1.md`](../blob/dev/docs/task-breakdown/sprint-1.md) and the Definition of Done in [`docs/task-breakdown/team-and-process.md`](../blob/dev/docs/task-breakdown/team-and-process.md), including the `docs/api-specs/_index.md` status set to `OK` and live/E2E evidence.
- [ ] No `.env`, `*.pem`, or other secret files committed; files were staged explicitly, never with `git add -A` or `git add .`.
- [ ] Migration files, if any, were generated after rebasing on `dev` and verified with `bun run db:migrate && bun run db:seed`.
- [ ] Branch name follows `<type>/<CARD-ID>-<kebab-title>` and commits carry `Refs:` and `AC:` with no attribution trailers, per [`10-comments-commits-and-docs.md`](../blob/dev/docs/coding-standard/10-comments-commits-and-docs.md).