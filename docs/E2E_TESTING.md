# E2E Testing Guide — FasTicket

**Version:** 2.0
**Date:** 2026-12-14
**Author:** Tech Lead  
**Status:** Active
**Phase:** Release

This guide describes the live Playwright harness that ships with the repository. The harness proves flows that only work when the SPA, API, session, database, and permissions run together. It is not a replacement for unit or integration tests.

## 1. Scope

The live suite covers the in-scope user stories: auth, master data, ticket creation and listing, detail, priority, assignment, notifications, dashboard, ticket-code monitoring, logout, audit, comments, pending/resume, fixed, confirmation, password reset, and file attachments. Workflow (US-19) is out of scope and has no live test.

## 2. Install

```bash
bun install --frozen-lockfile
bunx playwright install chromium
```

Docker Desktop must be running. The runner starts its own PostgreSQL 17 container, applies migrations, seeds the database, and removes the container when the run ends.

## 3. Layout

```text
apps/web/
├─ e2e/
│  ├─ live/
│  │  ├─ run.ts                 # Docker + migrate + seed + Playwright
│  │  ├─ compose.yaml           # disposable PostgreSQL
│  │  ├─ repository.ts          # main live fixture
│  │  ├─ helpers.ts             # state, login, selectors, toasts
│  │  ├─ *.live.ts              # one file per FE card or flow
│  │  └─ *.repository.ts        # per-flow fixture setup
│  └─ ...
├─ playwright.live.config.ts
└─ playwright.config.ts
```

The live runner writes `test-results/live-results.json` and `test-results/live-state.json` under `apps/web/`.

## 4. Commands

```bash
# Full tracked live suite (34 tests)
bun run --cwd apps/web test:e2e:live

# One file
bun run --cwd apps/web test:e2e:live fe-13.live.ts

# Normal Playwright config, when a browser-only spec is added
bun run --cwd apps/web test:e2e
```

The live runner accepts Playwright arguments after the script name. It always uses one worker because ticket flows share state.

## 5. Configuration

`apps/web/playwright.live.config.ts`:

- `testDir: ./e2e/live`
- `testMatch: **/*.live.ts`
- one worker, zero retries
- Chrome channel, base URL `http://127.0.0.1:6174`
- trace retained on failure
- JSON reporter at `test-results/live-results.json`

`run.ts` owns the environment:

- `APP_ENV=test`
- `DATABASE_URL=postgres://fasticket:...@127.0.0.1:55432/fasticket_fe01_e2e`
- `CORS_ORIGINS=http://127.0.0.1:6174`
- disposable compose project per run

## 6. Test Data and Auth

- The main fixture seeds four roles and the master data needed by the suite.
- Each flow creates the accounts and tickets it needs with unique names or a run marker.
- Tests authenticate by issuing a session directly in the fixture and setting the `ft_session` cookie through `login()`.
- Do not hardcode the production admin email. Read the live state (`adminEmail`, `adminId`) when a test needs the seeded admin.
- Reset between suites with the disposable database, not by deleting rows from a shared database.

## 7. Selectors

- Prefer `getByRole`, `getByLabel`, and stable text from the AC.
- Use `data-testid` only when no stable label exists.
- Do not select by Tailwind class or DOM position.
- For assignment, select by account ID, not by a display-name substring.

## 8. Assertions

- Use web-first assertions that auto-wait.
- Do not use `waitForTimeout` as synchronization.
- Assert the visible status, ticket code, notification, toast, error code, and audit effect.
- For permission failures, assert the control is absent or disabled and, where relevant, the API status.
- For downloads, assert `Content-Disposition`, `Content-Type`, and `X-Content-Type-Options`.

## 9. Evidence

A live run is evidence only when the JSON result exists and reports zero unexpected and zero flaky tests:

```text
apps/web/test-results/live-results.json
```

The review workspace keeps per-AC visual evidence (`US-xx-*/AC-xx.yy.png`) and `AC-TEST-MATRIX.md` outside this repository. They are not committed to `dev` or `main`. Screenshots are an index of the reviewed state, not a substitute for the behavioral assertion.

## 10. CI

CI runs `quality`, `shared`, `api`, `web`, and `image`. The live suite is a release gate because it needs Docker and a browser; run it on the gate host before promoting `dev` to `main`. It is not a required GitHub check yet because a Docker-in-Docker browser job would slow every pull request.

## 11. Flake Policy

- Zero retries locally and in the release gate.
- One worker for stateful ticket flows.
- Every spec prepares its own data; no spec depends on another spec's rows.
- A test that fails because of stale data is fixed by isolating the fixture, not by widening the assertion.
- A flaky test is fixed or removed before the release. It is not accepted as "known flaky".

## 12. Current Status

- Playwright is installed and the live suite is tracked.
- The last full run on the fixture-fix branch passed 34/34 tests, 0 skipped, 0 unexpected, 0 flaky.
- The runner uses real PostgreSQL, the real API, and the real web build; it does not use HTTP stubs.
- The review workspace contains 139 in-scope AC screenshots outside the repository; they are not shipped to the deploy branches.