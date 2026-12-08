# FE-S1-04: PR 14 review follow-up

Runner ownership and combined evidence writing are updated in [Round 2](FE-S1-04-round-2.md); the seven-test result below is historical.

F1: live acceptance is reproducible with `bun run --cwd apps/web test:e2e:live` using the existing disposable PostgreSQL 17 harness. The baseline is dev 70a8748 and all auth/me, Project, Role and Division requests use the unmodified production app. No page.route mocks are installed by the live suite. Persisted projects are read through the documented list endpoint, which has no GET-by-id route.

The two Project scenarios cover list, create/cancel, optional null End Date, edit/cancel, persisted dates after browser reload, client date-range rejection with field clearing, real API 422 rejection, delete/cancel and disappearance from a fresh API list after deletion. A real ticket relation seeded through the test repository blocks deletion; a User session receives 403 on mutation. Five baseline Users integration scenarios run alongside them. Test containers and servers are removed afterward.

F2: Project screen responsibilities are split into feature-local state.ts and views.tsx. Form validation/persistence, form state, input fields and modal composition are separate named responsibilities. Each named feature function is under 50 lines after formatting; files stay under 300 lines. Existing copy, table columns, sizing, form validation, cancellation and confirmation behavior are preserved.

Evidence: e2e/live/projects.live.ts, [live results](FE-S1-04-live-result.json), [ticket-linked deletion rejection](FE-S1-04-live.png). The standard fixture suite remains complementary. Native Biome is blocked locally; official WASM checks and GitHub native CI provide quality checks. This follow-up adds no backend application implementation or interactive demo mode. Reviewer approval remains required.
