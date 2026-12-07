# AGENTS.md — Canonical Project Governance

## Project Overview
- **Project Name:** FasTicket
- **Framework & Operating System:** ARX Lead System
- **Status:** Phase 0 (Foundation)

## ARX Lead Core Invariants
1. **No Fullstack:** FE track (`FE-*`) and BE track (`BE-*`) are strictly separate with separate roles, cards, modules, and review queues.
2. **Gate System:** Every structural choice (Stack, Database, Architecture, Auth, Deployment) goes through an explicit Ask-Gate. No silent defaults, no proceeding on silence.
3. **Traceability:** US → AC (`AC-XX.YY`) → Card (`FE-*` / `BE-*`) → Branch → PR → Commits.
4. **Decision Log:** Decisions recorded under `docs/decisions/<YYYY-MM-DD>-<gate>-<topic>.md`.
5. **Challenge Step:** Every recommendation is challenged with a risk/alternative before final approval.

## Active Source Document
- **File:** `docs/business/Doc_BA_Ticketing_Support_System.xlsx` (Product ID **PRD-009**)
- **Product:** Ticketing Support System — internal helpdesk for PT. Perkasa Pilar Utama
- **Decision record:** `docs/decisions/2026-12-07-gate-01-source-doc.md` (Q-01)
- **Findings:** `docs/business/BA_FINDINGS.md` — blocking F-01–F-04 resolved (Gate 0.10b); non-blocking F-05–F-09 remain open

## Project Snapshot (from source doc)
- **Roles:** Admin, User, Agent, Head of Division; self-registration defaults to User
- **Ticket lifecycle:** Open → Acknowledged → In Progress → Pending → Fixed → Done
- **Ticket code:** `TKT-YYYYMMDD-NNNN`
- **Attachments:** JPG/JPEG/PNG, total max 10 MB
- **Team:** FE — Darrel, Azis; BE — Mahes
- **Stack:** FE = SolidJS + Vite + TypeScript (Gate 0.2); BE = ElysiaJS + Bun + TypeScript (Gate 0.3)
- **Database:** PostgreSQL 17 + Drizzle ORM (Gate 0.4); migrations via `drizzle-kit`, plus a seed command
- **Architecture:** Modular monolith, one Elysia app, eight domain modules with enforced boundaries (Gate 0.5)
- **Modules:** Identity & Access, Users & Roles, Organization, Tickets, Workflow, Notifications, Audit, Reporting (Gate 0.5b)
- **Auth:** Custom hashed server-side sessions (SHA-256 token hash), Argon2id via `Bun.password`, two-layer RBAC + row-level scope, reset tokens single-use 30 min (Gate 0.6)
- **Deployment:** Docker Compose on one VPS (app + PostgreSQL 17 + Nginx), staging & prod as separate compose projects, off-box backups (Gate 0.7; proxy superseded by Gate 0.11)
- **Repository:** Bun workspaces monorepo — `apps/api`, `apps/web`, `packages/shared`, `packages/config`, `infra`, `docs` (Gate 0.8)
- **Scale / NFRs / timeline:** not stated in the source doc; tracked as findings, never guessed

## Foundation Status
- **Scaffold:** complete — monorepo, toolchain, identity/organization schema, eight module stubs, health endpoints, CI, Docker (Gate 0.9)
- **Verification:** `bun run check` green (typecheck, lint, tests, web build); migration and seed applied; Docker image builds
- **Deferred:** ticket, comment, attachment, workflow, notification, and audit tables move to the Spec phase (blocking BA findings resolved in Gate 0.10b)
- **Next:** task board is written; the capacity gap is recorded, implementation starts with the identity cards, and no card is done without AC evidence
