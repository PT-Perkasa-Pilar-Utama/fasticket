# Security Standard — FasTicket

**Version:** 1.0
**Date:** 2026-12-14
**Author:** Tech Lead
**Status:** Active
**Scope:** MVP, 23 user stories and 139 acceptance criteria

## Purpose

This folder is the audit view of the security design. It maps the OWASP API Security Top 10 (2023), the OWASP Top 10 for web applications (2021), and the ASVS 4.0.3 chapters to the controls that exist in this repository, with a status and the file that proves each claim.

It does not replace the technical specification. `docs/technical-specs/07-security.md` owns the control design (SEC-01 to SEC-43). This folder answers a different question: if an auditor asks where a control lives, which file do we open?

## How to read a row

| Status | Meaning |
| --- | --- |
| `Covered` | The control exists in the repository and has a test, a configuration file, or both. |
| `Covered + external gate` | The control exists, but its production proof depends on a host, DNS, certificate, SMTP relay, or human sign-off. The external gate is named. |
| `Residual risk` | The risk is accepted for the MVP with a stated reason. It is not silently ignored. |
| `Out of scope` | The feature or risk is removed from the MVP by a recorded decision. |

Every row names either a repository path or an accepted residual risk. No row is allowed to say "TODO" without a card or issue.

## Release gate

The MVP may face the internal network only when `docs/security-standards/04-release-gates.md` is complete. The external gates are DNS, TLS certificates, SMTP credentials, and BA UAT sign-off. The internal gates are the quality suite, the live E2E suite, the image build, and the compose validation.

## Authority

- Threat model and control IDs: `../technical-specs/07-security.md`
- Review checklist: `../code-review-checklist/04-security.md`
- Deployment steps: `../DEPLOYMENT_PLAN.md`
- Scope decision for Workflow: `../decisions/2026-12-14-us19-workflow-out-of-scope.md`
- API contract decision for ticket delete and attachment upload: `../decisions/2026-12-14-ticket-delete-and-attachment-upload.md`

## Files

| File | Contents |
| --- | --- |
| `01-owasp-api-top10.md` | OWASP API Security Top 10 2023 |
| `02-owasp-web-top10.md` | OWASP Top 10 2021 |
| `03-asvs.md` | ASVS 4.0.3 chapter-level mapping |
| `04-release-gates.md` | What must be true before the app faces a network |
| `05-scope-and-claims.md` | What this product can and cannot claim |