# Scope and Claims

**Status:** Active
**Last reviewed:** 2026-12-14

## What the product can claim

- An internal ticketing MVP for PT. Perkasa Pilar Utama with 23 in-scope user stories and 139 acceptance criteria.
- Dynamic roles and permissions with a server-side permission guard and ticket row scope.
- Ticket lifecycle `Open -> Acknowledged -> In Progress -> Pending -> Fixed -> Done`, with assignment, priority, comments, attachments, notifications, dashboard, ticket-code monitoring, and audit trail.
- Password reset by SMTP with a single-use, 30-minute token and anti-enumeration behavior.
- A live E2E suite that runs the real web app, real API, and a disposable PostgreSQL database without HTTP stubs.
- A deployable Compose stack with a non-root API image, migration image, TLS proxy configuration, healthchecks, and backup/restore instructions.

## What the product cannot claim

- **24 user stories or 151 acceptance criteria.** US-19 Workflow and AC-19.01 to AC-19.12 were removed on 2026-12-14. The canonical count is 23 US / 139 AC.
- **A workflow engine or workflow screen.** The module name and permission keys are reserved, but no endpoint or screen is delivered.
- **MFA, SSO, or email verification.** Not implemented.
- **Antivirus or content disarm on uploads.** Only JPEG/PNG sniffing and size limits.
- **A WAF, DDoS protection, or multi-region availability.** The deployment is one VPS behind Nginx.
- **SOC 2, ISO 27001, or a penetration-test certificate.** No such audit was performed.
- **A shared rate limiter across replicas.** The current limiter is in-memory and correct for one API instance.
- **Full ASVS compliance.** `03-asvs.md` is a chapter-level mapping, not a certification.
- **UAT sign-off.** The BA sign-off is an external gate in `04-release-gates.md`.

## Evidence rules

1. A claim about an AC must point to a screenshot, a live test, an integration test, or a unit test. The AC-to-test matrix is kept in the review workspace outside this repository.
2. A claim about security must point to a file in this folder and the control it cites.
3. A claim about deployment must point to a command that ran on the target host, not to a local build.
4. A residual risk must appear in `04-release-gates.md` with a reason and a revisit trigger.
5. A removed feature must appear in a decision record; it must not be silently deleted from the history.