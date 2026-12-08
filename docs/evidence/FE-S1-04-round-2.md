# FE-S1-04: PR 14 Round 2 runner isolation and integration

Review baseline: 226d31e. Target integrated: dev 8c4d0bb. Round 2 resolved the earlier integration/component-size findings (F1/F2); this follow-up addresses F3/F4.

## F3: Invocation ownership

The runner acquires an atomic Docker-daemon-wide named container lock before invoking Compose, migration, seed or Playwright. The lock is never started. If another invocation owns the name, acquisition fails and the second invocation touches no Compose resources. This covers parallel runs from different checkouts using the same Docker daemon. Fixed host ports remain protected by this exclusive lock.

Each invocation also generates a unique Compose project name from its UUID. The Compose file no longer fixes a global name. There is no initial down/reset operation. The finally block runs down only for that invocation's project, then releases the lock by the exact container ID returned at acquisition, not by a global name. A failed lock acquisition performs no cleanup. No stale-lock takeover or automatic removal of another invocation's resources occurs.

Normal success/failure releases owned resources. A hard process/host termination may leave a lock: inspect fasticket-live-verification-lock and its fasticket.live.owner label, confirm the corresponding run is no longer active, then remove that specific stale container ID manually. The runner intentionally refuses to guess ownership.

Regression: e2e/live/ownership.live.ts launches the same full runner while the first suite is active. It requires an actual Docker name-conflict rejection, checks exit status and lock name, and verifies production /readyz returns database-ready before and after. The remaining real API tests then complete on the first run's database. This is not a mocked ownership check.

## F4: Shared runner conflict

The latest dev merge is resolved by removing the card-specific writeResult call. writeResults discovers all exercised card IDs from AC identifiers in the completed report and writes their separate evidence files. The final run writes FE-S1-01-live-result.json, FE-S1-02-live-result.json and FE-S1-04-live-result.json. Every file records the actual complete suite, including outcomes and timing; no Roles result is renamed into a Projects-only result or lost by selecting one branch's hard-coded card.

## Reproduce and results

Run `bun run --cwd apps/web test:e2e:live` with Docker Linux containers and Chrome. It uses the existing isolated PostgreSQL 17 database, real production auth and feature endpoints, and no page.route mocks. No demo runtime or backend application changes are introduced.

Final run: 10 passed, 0 failed, 0 skipped (1 ownership regression, 2 Projects, 2 Roles, 5 Users). The earlier independently reported Users DELETE timeout did not recur in this run. All 18 standard browser regressions and 59 workspace unit tests, workspace typecheck, live-suite typecheck and production build passed. Official Biome WASM reports no errors/format differences; native CI verification is separate because Windows blocks the native binary locally. See [live report](FE-S1-04-live-result.json).

The previous seven-test evidence is historical; the regenerated reports contain this new ten-test run. Reviewer approval remains required.
