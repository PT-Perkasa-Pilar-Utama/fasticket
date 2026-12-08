# FE-S1-02: PR 13 live integration

Review F1 is submitted for re-review with live API evidence, not fixture success alone. Baseline dev 70a8748 supplies real auth/me, Users, Roles and Organization endpoints. No production auth adapter or mock is used in this live run.

Run `bun run --cwd apps/web test:e2e:live` with Docker Linux containers and Chrome. The existing isolated PostgreSQL 17 runner migrates/seeds a disposable database, uses real persisted cookie sessions and production authorization, and removes its database/server processes after the run. The baseline Users suite is retained.

Results: 7 live tests passed (2 Roles scenarios plus 5 baseline Users). Role acceptance covers list, create/cancel, read-only permission detail, edit/cancel, replacement that removes ticket.create and adds ticket.read, persisted GET and reload, delete/cancel and GET 404 after deletion. Negative paths verify system-role deletion protection and real 403 rejection for a User session. No page.route handler is installed in these scenarios. The standard fixture tests remain complementary.

Evidence: [result JSON](FE-S1-02-live-result.json), [live role list](FE-S1-02-live.png), e2e/live/roles.live.ts. Workspace typecheck, live-suite typecheck, 59 unit tests and build passed. Biome WASM reported no errors/format differences; native checking is provided by CI because Windows blocks its executable locally. No interactive demo runtime is published. Reviewer approval remains required.
