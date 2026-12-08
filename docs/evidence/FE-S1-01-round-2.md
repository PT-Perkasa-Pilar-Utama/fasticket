# FE-S1-01: PR 12 Round 2 live integration

## Review and scope

Round 2 withdrew F1 after inspecting collectPages. Its remaining blocker, F2, requires browser evidence against the real BE-S1-01 API and database. The branch now includes dev 1442e9e, which supplies the Users, Roles and Divisions implementations. The server-pagination improvement and regressions from Round 1 are retained.

This follow-up adds an isolated live acceptance suite. It does not change backend application code or ship demonstration functionality. The reviewer retains the decision to resolve F2 and approve the card.

## Reproduce

Prerequisites: Bun, Docker Desktop with Linux containers, and Chrome. From the repository root run:

```powershell
bun run --cwd apps/web test:e2e:live
```

The runner creates only the fasticket-fe01-live Compose project. It uses PostgreSQL 17 with temporary memory-backed data at 127.0.0.1:55432, database fasticket_fe01_e2e, runs the real migrations and development seed, then inserts 104 extra users and real ticket relations through a test repository. It starts the API transport at 127.0.0.1:3301 and the ordinary SolidJS app at 127.0.0.1:6174. One Chrome worker performs the tests. Server processes and the database container are removed after completion, including failure. Other databases and services are not reset. These ports must be free.

The test repository rejects other database URLs or APP_ENV values. Tokens are generated per run, stored only in the ignored test-results directory, and hashed in the real sessions table. Database setup and verification queries are confined to that test repository. All acceptance mutations under test use the real browser/client and production HTTP handlers, services, transactions, repositories and PostgreSQL.

## Auth boundary

BE-S1-07 login/auth-me is still pending. A test-only transport answers GET /api/v1/auth/me by resolving the actual ft_session cookie through resolveActorFromSession and loading the actual user and permissions from PostgreSQL. It does not inject an Actor into Users handlers or bypass authorizeRequest. Every Users, Roles and Divisions request is delegated unchanged to the production app. There are no page.route HTTP fixtures or mocked repositories in the live suite.

This proves FE-S1-01 wiring using persisted cookie sessions, not the separate login/logout user stories. Login, registration and production auth/me remain owned by their existing cards. The adapter exists only under e2e/live and is not imported into the application bundle.

## Acceptance evidence

| Flow | Evidence |
| --- | --- |
| List and paginate (AC-01.01) | 105 PostgreSQL users; browser reaches page 15 and fixture104; server total remains 105. |
| Create (AC-01.02, AC-01.03, AC-01.13) | Browser POST returns 201/UUID, empty Role defaults to User, explicit Head of Division is persisted, password verifies against its stored hash, user.created audit exists. |
| Read/edit (AC-01.05, AC-01.06) | Browser reload and GET /users/:id retain the division ID; PATCH persists name/division/role, reload reflects the update, user.updated audit exists, target sessions are revoked. |
| Delete (AC-01.08, AC-01.09) | Browser DELETE returns 204, database row is inactive with deleted_at set, sessions are removed, user.deleted audit exists, GET returns 404 and reload omits the row. |
| Cancel/validation (AC-01.04, AC-01.07, AC-01.10, AC-01.15) | Required validation and all three cancel paths send zero mutation requests; edited values remain unchanged. |
| Duplicates (AC-01.11, AC-01.16) | Real backend rejects username/email conflicts; backend Indonesian messages display and only the duplicate field clears. |
| Self-delete/ticket links (AC-01.12, AC-01.14) | Own Delete button is disabled and direct DELETE is rejected; creator-linked and assignee-linked users are rejected and retained. |
| Access control | A persisted User session is denied by UI and real Users middleware (403); missing cookie returns 401. |

Final live run: **5 passed, 0 failed, 0 skipped**. See [machine-readable result](FE-S1-01-live-result.json). The complete local report is apps/web/test-results/live-results.json (ignored). Screenshots: [real pagination](FE-S1-01-live-pagination.png), [persisted edit after reload](FE-S1-01-live-edit.png).

The standalone branch also passes typecheck, the live-suite TypeScript check, 49 workspace unit tests, production build, and the official Biome 2.6.10 WASM checker. Native Biome is blocked by Windows Application Control locally; GitHub CI checks it natively. The standard HTTP-fixture suite passed all 15 tests as a separate regression gate, not the source of live persistence evidence.

Round 1's missing role/division and stopped-Docker observations are historical and superseded by this run. App-shell cleanup PR 22 remains the baseline dependency. No demo branch or interactive demo runtime is published.
