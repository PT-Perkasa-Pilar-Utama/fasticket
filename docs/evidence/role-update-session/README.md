# Role update session regression (FE-S1-02)

Verified on 2026-12-16 against the running local frontend, actual Elysia API and PostgreSQL 17. No HTTP fixtures or demo adapter were used for the live check.

## Before and after

Previously, every Edit Role submission issued PUT /roles/:id/permissions, even when the selected permission set was unchanged. The backend correctly revoked all affected sessions; subsequent frontend refetches redirected the actor to Login before the Roles toast could be seen.

The frontend now compares permission sets without relying on order. Unchanged permissions do not trigger PUT. Description-only updates retain the current session. A successful permission update to the actor's own role explicitly clears the frontend session and carries the existing `Role was Updated` message once to Login. The shared success toast expires after three seconds and supports manual dismissal. SEC-17 session revocation is preserved; no backend or authorization policy changed.

## Evidence and reproduction

- [Live result](result.json)
- [Admin unchanged-permission update](admin-update.png)
- [Success notice after required re-login](login-success.png)
- [Executable live check](live-check.mjs)

Start a normal frontend with the actual API and an isolated migrated/seeded local PostgreSQL database. Supply FASTICKET_ADMIN_USERNAME and FASTICKET_ADMIN_PASSWORD through the environment, then run `bun docs/evidence/role-update-session/live-check.mjs`. FASTICKET_LOCAL_URL defaults to http://127.0.0.1:5173; the script rejects non-local hosts. It creates a temporary role/account for the permission-change check and soft-deletes those QA records afterwards through the API. No credentials or session cookies are written to the evidence.

1. As Admin, open Roles, edit Admin and submit unchanged. Verify success and authenticated /auth/me (200), with no permission PUT request.
2. On an isolated QA role with the relevant role-management permissions, change only Description. Verify success, no permission PUT and /auth/me 200.
3. Change a permission on the QA actor's own role. Verify one successful PUT, redirect to Login, `Role was Updated`, /auth/me 401 and toast expiry. This avoids revoking other users' Admin sessions while proving the same own-role path.

## Checks

- Workspace typechecks and scoped E2E TypeScript check: passed.
- Unit/API tests: 243 passed (5 shared, 152 API, 86 frontend).
- Roles Playwright suite: 5 passed, covering existing CRUD/mobile behavior, unchanged permissions, description-only updates, own-role re-login/one-time toast and failed permission updates.
- Production frontend build: passed.
- Biome WASM check over the 448 tracked supported source/config files included by the repository policy: no errors, no formatting differences; four existing warnings. Native Biome could not spawn on Windows (EUNKNOWN), so the native combined check is not claimed green.
- Live API/PostgreSQL assertions: all six result flags true.

The Roles fixture now stubs the header unread-count request, preventing the real backend's unauthenticated notification response from terminating a fixture session. Live integration is verified separately above.
