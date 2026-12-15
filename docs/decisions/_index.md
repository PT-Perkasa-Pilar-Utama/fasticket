# Decision Log — Index

One decision per dated file. The newest decisions are listed last. A gate that is not recorded here was not closed.

| # | Date | Gate | Decision | File |
| --- | --- | --- | --- | --- |
| 1 | 2026-12-07 | 0.1 Source doc | BA `Doc_BA_Ticketing Support System` (PRD-009) is the source of truth | `2026-12-07-gate-01-source-doc.md` |
| 2 | 2026-12-07 | 0.2 FE stack | SolidJS + Vite + TypeScript | `2026-12-07-gate-02-fe-stack.md` |
| 3 | 2026-12-07 | 0.3 BE stack | ElysiaJS + Bun + TypeScript | `2026-12-07-gate-03-be-stack.md` |
| 4 | 2026-12-07 | 0.4 Database | PostgreSQL 17 + Drizzle ORM | `2026-12-07-gate-04-database.md` |
| 5 | 2026-12-07 | 0.5 Architecture | Modular monolith | `2026-12-07-gate-05-architecture.md` |
| 6 | 2026-12-07 | 0.5b Modules | Eight domain modules | `2026-12-07-gate-05b-modules.md` |
| 7 | 2026-12-07 | 0.6 Auth | Hashed server-side sessions + two-layer RBAC/row scope | `2026-12-07-gate-06-auth.md` |
| 8 | 2026-12-07 | 0.7 Deployment | Docker Compose on one VPS, staging + prod | `2026-12-07-gate-07-deployment.md` |
| 9 | 2026-12-07 | 0.8 Repository | Bun workspaces monorepo | `2026-12-07-gate-08-folder-structure.md` |
| 10 | 2026-12-07 | 0.9 Scaffold | Foundation scaffold built and verified | `2026-12-07-gate-09-scaffold.md` |
| 11 | 2026-12-07 | 0.10b BA findings | Blocking F-01–F-04 resolved by renumbering + tagged assumptions | `2026-12-07-gate-10b-ba-resolution.md` |
| 12 | 2026-12-07 | Spec API style | REST + Eden Treaty | `2026-12-07-spec-api-style.md` |
| 13 | 2026-12-07 | Spec Forms | TanStack Solid Form + TypeBox adapter | `2026-12-07-spec-forms.md` |
| 14 | 2026-12-07 | Spec Email | Company SMTP + Mailpit dev | `2026-12-07-spec-email.md` |
| 15 | 2026-12-07 | Spec Workflow | All matches, ordered, once per event | `2026-12-07-spec-workflow.md` |
| 16 | 2026-12-07 | Spec NFR | Internal baseline profile | `2026-12-07-spec-nfr.md` |
| 17 | 2026-12-07 | Spec Delete | Soft delete with archive | `2026-12-07-spec-delete-policy.md` |
| 18 | 2026-12-07 | Spec Proxy | Nginx single-domain production proxy | `2026-12-07-spec-proxy-nginx.md` |
| 19 | 2026-12-07 | Spec API contract | `/api/v1`, envelopes, cookie auth, action endpoints | `2026-12-07-spec-api-contract.md` |
| 20 | 2026-12-07 | Plan sprint | One 10-day sprint, full scope, spillover accepted | `2026-12-07-plan-single-sprint.md` |
| 21 | 2026-12-07 | Standard | Baseline strict coding profile and review checklist | `2026-12-07-standard-coding-profile.md` |
| 22 | 2026-12-07 | Branch model | `main` primary/release, `dev` daily integration | `2026-12-07-branch-model.md` |
| 23 | 2026-12-07 | BA revision 2 | Copy 2 is identical; canonical count remains 24 after fixing duplicate US-19 | `2026-12-07-ba-revision-2.md` |
| 24 | 2026-12-07 | CI | Four always-on jobs: quality, shared, api, web | `2026-12-07-ci-four-jobs.md` |
| 25 | 2026-12-14 | Release scope | US-19 Workflow and AC-19.01-12 removed; canonical scope is 23 US / 139 AC | `2026-12-14-us19-workflow-out-of-scope.md` |
| 26 | 2026-12-14 | API contract | Ticket archive delete and post-create attachment upload implemented; Q-27 resolved | `2026-12-14-ticket-delete-and-attachment-upload.md` |

## Open assumptions

| Tag | Assumption | Owner | Resolve by |
| --- | --- | --- | --- |
| `[ASSUMED Q-08]` | VPS baseline 2 vCPU / 4 GB RAM / 40 GB SSD | Tech Lead | First deployment |
| `[ASSUMED Q-09]` | Domain/subdomain names for staging and production | Tech Lead | Deployment gate follow-up |
| `[ASSUMED Q-11]` | 200 users, 50 concurrent, 1,000 tickets/month, 5 GB attachments/year | Tech Lead | After 30 days of usage |
| `[ASSUMED Q-12]` | Internal MVP target 8 weeks after spec approval | Tech Lead | Sprint planning |
| `[ASSUMED Q-13]` | Success metrics and 24-month audit retention | Tech Lead | First monthly review |
| `[ASSUMED Q-22]` | Notification polling every 30 seconds | Tech Lead | First notification card |
| `[ASSUMED Q-23]` | ISO 8601 dates until BA confirms the date format | BA | Before ticket form card |
| `[ASSUMED Q-24]` | Asia/Jakarta timezone; Admin superuser on tickets | BA | Before ticket state machine card |
| `[ASSUMED Q-25]` | Free text covers title, description, and ticket code | BA | Before search card |
| `[ASSUMED Q-26]` | Upload directory `/data/uploads` in staging and production | Ops | First deployment |

## Open business findings

See `docs/business/BA_FINDINGS.md`. Blocking findings F-01–F-04 are resolved; non-blocking F-05–F-09 remain open.

## US-12 priority copy

See [the recorded owner decision](2026-12-09-us12-priority-copy.md) for retained Figma action and success wording in PR #26.

## US-16 monitoring presentation

See [the recorded owner decision](2026-12-10-us16-monitor-design.md) for the single Figma monitor trigger, retirement of the temporary Recent Tickets filter, and accepted copy policy in PR #41.

## US-20 comments

See [authorization and merge order](2026-12-10-us20-comment-access.md) for the current API gate and BE follow-up, and [Figma copy](2026-12-10-us20-comment-copy.md) for the owner-selected comment labels and timestamp presentation.

## User-form and ticket-option audit fixes

See [the owner decision](2026-12-15-user-form-ticket-options.md) for Figma validation copy, Select Role, the self-role UI guard and the issue #80 FE/BE merge dependency.
