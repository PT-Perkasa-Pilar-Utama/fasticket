# FasTicket — Canonical Project File

Internal ticketing support system for **PT. Perkasa Pilar Utama**. Product ID **PRD-009**, BA: **Fahrudin**, approval submitted to **Andreas Octavianus** and still pending (finding F-06).

This file is the single source of truth for agents and contributors. `AGENTS.md` is only an adapter that points here. If the two disagree, this file wins and the adapter is fixed.

## Source doc (designated)

BA workbook `docs/business/Doc_BA_Ticketing_Support_System.xlsx` (Product ID PRD-009). It contained 24 User Stories and 151 Acceptance Criteria in the original baseline. The delivered MVP scope is 23 User Stories and 139 Acceptance Criteria after US-19 Workflow was removed on 2026-12-14. The original workbook is **local-only and gitignored**; never commit it or move it to a public repository. Known document defect: the story sheet repeats US-19 for Workflow and Comment and labels Reset Password as US-23, while its ACs use US-24. The corrected unique count in the workbook is 24; the delivered scope is 23 because Workflow is removed by decision.

Derived canonical documents:

- `docs/business/user-story.md` — 23 in-scope US with corrected IDs.
- `docs/business/acceptance-criteria.md` — 139 in-scope AC; the intentional gap after AC-11.04 stays visible.
- `docs/business/BA_FINDINGS.md` — F-01 to F-09 with resolution status.
- `docs/decisions/2026-12-07-gate-10b-ba-resolution.md` — renumbering and accepted assumptions.

Every recommendation and every card must trace to this source. Anything not in it is tagged `[ASSUMED Q-NN]` or `[COPY-TBD Q-NN]` and asked.

## Extracted constraints (from the source doc and decisions)

- **Personas:** Admin, User, Agent, Head of Division. Self-registration defaults to User. Only Admin changes roles.
- **Ticket lifecycle:** Open -> Acknowledged -> In Progress -> Pending -> Fixed -> Done. Done is terminal.
- **Ticket code:** `TKT-YYYYMMDD-NNNN`, issued by a transactional daily counter.
- **Scale:** `[ASSUMED Q-11]` up to 200 registered users, 50 concurrent users, 1,000 tickets per month, 5 GB attachments per year.
- **Performance:** 99.5% availability during business hours, p95 read under 300 ms, p95 write under 500 ms, LCP under 2 s, RPO 24 hours, RTO 4 hours, audit retention 24 months (`docs/technical-specs/08-nfr.md`).
- **Timeline:** one sprint of 10 working days, full MVP scope, spillover accepted (`docs/decisions/2026-12-07-plan-single-sprint.md`). Capacity is 30 dev-days; planned in-scope work is about 85 dev-days.
- **Feature surface:** dynamic roles and permissions; users, divisions, projects, categories; ticket create/list/filter/detail/assignment/priority; comments; JPG/PNG attachments max 10 MB total; in-app notifications with 30-second polling; dashboard and ticket-code monitoring; append-only audit; password reset by SMTP with a 30-minute single-use link.
- **Deletion:** soft delete with `deleted_at`; no hard delete of history.
- **Copy:** user-facing strings follow the BA text verbatim in Indonesian. Code, identifiers, error codes, commits, and PR text are English. Specs are English.
- **Open assumptions:** Q-08 (VPS sizing), Q-09 (domain), Q-11 (scale), Q-12 (timeline), Q-13 (metrics/retention), Q-22 (notification read/polling), Q-23 (date format), Q-24 (timezone/Admin superuser), Q-25 (search fields), Q-26 (upload directory), Q-28 (audit/reporting permission keys).
- **Open findings:** F-05 (TBD page after Done), F-06 (BA approval pending), F-07 (date format), F-08 (NFRs), F-09 (security requirements).

## Work model

- **The Tech Lead decides.** The agent assists with documents, analysis, review, and preparation. The agent does **not** write application code and does **not** execute build cards without an explicit order from the Tech Lead.
- When the Tech Lead explicitly orders a card, the agent follows the repo-local skills in `.claude/` and the documents in `docs/`.
- FE and BE are separate tracks. No fullstack role, card, module, or review. A change spanning both is one `FE-*` card plus one `BE-*` card joined by the API contract.
- Layered architecture: thin route -> service (business rules) -> repository (data access). Frontend talks to the API only through the typed Eden client.
- Business constants (statuses, permissions, limits, attachment rules) live in `packages/shared`; never in environment variables and never duplicated as literals.
- Branch model: `main` is the primary/release branch and the GitHub default; `dev` is the daily integration branch. Cards branch from `dev` and open PRs against `dev`; the Tech Lead promotes `dev` to `main` after verification.
- One card = one branch = one PR. Card IDs are `BE-S1-NN`, `FE-S1-NN`, `TL-S1-NN`, or `DB-S1-NN`.
- Branch pattern: `<type>/<CARD-ID>-<slug>`, for example `feat/BE-S1-01-identity-schema`.
- Commits use Conventional Commits and cite the card and AC. No attribution trailers. Never `git add -A`.
- Open work is tracked as a card or an issue. Merged code contains no `TODO`, `FIXME`, `skip`, `only`, or commented-out code.
- Daily triage is required because the one-sprint plan is over capacity. No card is marked done without its AC evidence.

## Skill routing (repo-local ONLY)

**Hard rule:** the agent and every developer may use only the skills and commands inside this repository:

- `.claude/skills/` — one folder per task, read through its `SKILL.md`.
- `.claude/commands/` — ready-to-run commands.
- `.claude/settings.json` — permissions for the repo-local agent.

Do not reference, require, or assume any skill that lives on a personal machine, including `~/.agents/skills/` or `C:\Users\PPU\.agents\skills\`. The `.claude/` tree is repository tooling; it is excluded from the application lint and is not part of the shipped app. A clean clone must be workable from these documents and the repo-local skills. The TL's personal skills are the TL's; their outputs for this project are already written in `docs/`.

| Task | Repo-local skill or command | Reference |
| --- | --- | --- |
| Start a card | command `start-task`, skill `codebase-navigation` | `docs/task-breakdown/sprint-1.md`, this file |
| Add a backend endpoint | `add-api-endpoint` | `docs/api-specs/`, `docs/coding-standard/03-structure-and-layering.md` |
| Add a Drizzle migration | `add-drizzle-migration` | `docs/technical-specs/06-data-model.md` |
| Add a shared schema or constant | `add-shared-schema` | `packages/shared/`, `docs/api-specs/01-conventions.md` |
| Build a frontend feature | `add-frontend-feature` | `docs/coding-standard/03-structure-and-layering.md`, `docs/coding-standard/11-formatting.md` |
| Add a draft-and-submit form | `add-simpan-kirim-form` (only when a card requires it) | `docs/api-specs/`, `docs/coding-standard/05-error-handling.md` |
| Add an audit log entry | `add-audit-log` | `docs/technical-specs/15-audit-trail.md`, `docs/technical-specs/07-security.md` SEC-27/SEC-28 |
| Add an E2E Playwright flow | `add-playwright-mcp-flow` | `docs/coding-standard/08-tests.md`, `docs/technical-specs/04-tech-stack.md` |
| Commit | skill `git-commit`, command `commit-and-push` | `docs/coding-standard/10-comments-commits-and-docs.md` |
| Pre-PR check | skill `developer-pre-pr-checklist`, command `review-changes` | `docs/code-review-checklist/` |
| Code review | command `review-changes` | `docs/code-review-checklist/`, `docs/technical-specs/07-security.md` |
| Debug an issue | command `debug-issue` | `docs/technical-specs/`, container logs; troubleshooting guide not written yet |
| Refactor a large file | skill `refactor-large-file`, command `refactor-safely` | `docs/coding-standard/04-file-and-function-size.md` |
| Prose or UX copy | `stop-slop` | AC verbatim rule in this file |
| UI polish | `impeccable`, `design-taste-frontend`, `emil-design-eng`, `high-end-visual-design`, `review-animations`, `redesign-existing-projects` | `docs/coding-standard/11-formatting.md` |
| Explore the codebase | command `explore-codebase`, skill `codebase-navigation` | `README.md`, `docs/technical-specs/03-repository-structure.md` |

The TL pipeline that produced these documents (arx-lead, technical-spec, api-spec, task-breakdown, coding-standard, lead-review, tdd, e2e, test-audit, tech-lead-setups, work-card) is **not** in `.claude/` and must not be required. Its outputs are the files under `docs/`. If a task needs a process that is not documented, propose a document addition to the TL instead of reaching for a personal skill.

## Context recovery checklist

On session restart or compaction:

1. Re-read this file in full.
2. Read `docs/decisions/_index.md` and the newest decision files.
3. Confirm the phase, the open gate, and the current card.
4. Confirm the US/AC baseline: 23 US and 139 AC with corrected IDs; use `docs/GLOSSARY.md` for domain terms.
5. Confirm the stack decisions and their gate files.
6. Check `docs/api-specs/_index.md`: 50 operations `OK`, reset-state `SCAFFOLD`, 4 Workflow operations `OUT-OF-SCOPE`, 0 `TODO`.
7. Check `docs/task-breakdown/_index.md`: 23 BE cards, 24 FE cards, one 10-day sprint, all in-scope cards merged.
8. Check `git status`, `git remote -v`, and the current branch before any change.
9. List the open tags and findings above; do not silently resolve them.

## Stack decisions

| Concern | Decision | File |
| --- | --- | --- |
| Source doc | BA PRD-009 | `docs/decisions/2026-12-07-gate-01-source-doc.md` |
| Frontend | SolidJS + Vite + TypeScript | `docs/decisions/2026-12-07-gate-02-fe-stack.md` |
| Backend | ElysiaJS + Bun + TypeScript | `docs/decisions/2026-12-07-gate-03-be-stack.md` |
| Database | PostgreSQL 17 + Drizzle ORM | `docs/decisions/2026-12-07-gate-04-database.md` |
| Architecture | Modular monolith | `docs/decisions/2026-12-07-gate-05-architecture.md` |
| Modules | 7 delivered modules; Workflow reserved and out of scope | `docs/decisions/2026-12-14-us19-workflow-out-of-scope.md` |
| Auth | Hashed sessions + two-layer RBAC | `docs/decisions/2026-12-07-gate-06-auth.md` |
| Deployment | Docker Compose + Nginx/TLS, one VPS | `docs/decisions/2026-12-07-gate-07-deployment.md`, `docs/decisions/2026-12-07-spec-proxy-nginx.md` |
| Repository | Bun workspaces monorepo | `docs/decisions/2026-12-07-gate-08-folder-structure.md` |
| API style | REST + Eden Treaty | `docs/decisions/2026-12-07-spec-api-style.md` |
| API contract | `/api/v1`, envelopes, action endpoints | `docs/decisions/2026-12-07-spec-api-contract.md` |
| Forms | TanStack Solid Form + TypeBox | `docs/decisions/2026-12-07-spec-forms.md` |
| Email | Company SMTP + Mailpit dev | `docs/decisions/2026-12-07-spec-email.md` |
| Workflow | Out of scope; design record retained | `docs/decisions/2026-12-14-us19-workflow-out-of-scope.md` |
| NFR | Internal baseline | `docs/decisions/2026-12-07-spec-nfr.md` |
| Delete | Soft delete | `docs/decisions/2026-12-07-spec-delete-policy.md` |
| Coding profile | Baseline strict | `docs/decisions/2026-12-07-standard-coding-profile.md` |
| Sprint plan | 1 sprint x 10 days, in-scope MVP, spillover | `docs/decisions/2026-12-07-plan-single-sprint.md` |

## Status

- **Phase:** Build complete for the in-scope MVP; release preparation.
- **MVP:** Bun workspaces, Elysia API with 50 operations `OK`, seven delivered modules, Drizzle schema and migrations, idempotent seed, SolidJS SPA, CI 5 jobs, live Playwright E2E, Docker Compose + Nginx/TLS, and Mailpit dev. `bun run check` is green.
- **Board:** 47 cards (23 BE, 24 FE), one card per in-scope US plus `FE-S1-00` app shell, one 10-day sprint. All in-scope cards are merged. Capacity is 30 dev-days against about 85 planned; spillover accepted by Q-30.
- **API tracker:** 50 operations `OK`, reset-state `SCAFFOLD`, 4 Workflow operations `OUT-OF-SCOPE`, 0 `TODO`.
- **Remote:** `origin` is `https://github.com/PT-Perkasa-Pilar-Utama/fasticket.git`. `main` is the primary/release branch and the GitHub default; `dev` is the daily integration branch.
- **Inventory:** 26 decision records, 15 technical-spec topics, 12 API-spec files, 12 coding-standard files, 8 review-checklist files, 47 cards, and the security standard under `docs/security-standards/`.
- **Local-only and ignored:** `.env`, `node_modules/`, `dist/`, coverage, logs, and the BA workbook (`docs/business/*.xlsx`, gitignored). Never commit the workbook or make the repo public.
- **Open tags:** Q-08, Q-09, Q-11, Q-12, Q-13, Q-22, Q-23, Q-24, Q-25, Q-26, Q-28 and findings F-05 to F-09. Q-27 is resolved by `docs/decisions/2026-12-14-ticket-delete-and-attachment-upload.md`.
- **Agent boundary:** BE and FE cards are not executed by the agent unless the Tech Lead gives an explicit order for a named card.

## Prohibitions

1. No fullstack role, card, module, or review.
2. No application code or build-card execution without an explicit Tech Lead order.
3. No personal or global skills; only `.claude/` and the documents in `docs/`.
4. No invented US, AC, metric, or requirement. Tag the gap and ask.
5. No direct database access outside a repository layer.
6. No status assignment outside the one state-machine function.
7. No `TODO`, `FIXME`, `skip`, `only`, or commented-out code in merged work.
8. No secret, token, password, or `.env` in Git or logs.
9. No public repository for this project.
10. No direct push to `main` or `dev`; cards merge through a PR to `dev`, and the TL promotes `dev` to `main` after verification.