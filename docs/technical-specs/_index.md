# Technical Specifications — FasTicket

**Version:** 0.1  
**Date:** 2026-12-07  
**Author:** Tech Lead  
**Status:** Draft for review  
**Phase:** Spec

This set describes how FasTicket is built. It is derived from the BA document in `docs/business/` and the decisions in `docs/decisions/`. Where the business docs are silent, the gap is tagged, never guessed.

## Table of Contents

1. [01. Overview](01-overview.md)
2. [02. System Architecture](02-system-architecture.md)
3. [03. Repository Structure](03-repository-structure.md)
4. [04. Tech Stack](04-tech-stack.md)
5. [05. Module Definitions](05-module-definitions.md)
6. [06. Data Model](06-data-model.md)
7. [07. Security](07-security.md)
8. [08. Non-Functional Requirements](08-nfr.md)
9. [09. Authentication and Authorization](09-auth.md)
10. [10. Integration Points](10-integrations.md)
11. [11. Environment Configuration](11-environment-configuration.md)
12. [12. Workflow Engine](12-workflow-engine.md)
13. [13. Search and Filter](13-search-and-filter.md)
14. [14. Attachment Storage](14-attachment-storage.md)
15. [15. Audit Trail](15-audit-trail.md)

## Companion Documents

| Document | Location | Status |
| --- | --- | --- |
| Business analysis and findings | `../business/` | Source; blocking findings resolved, non-blocking open |
| Decision log | `../decisions/` | Complete through Q-34 |
| Glossary | `../GLOSSARY.md` | Available |
| API specifications | `../api-specs/` | Available |
| Coding standard | `../coding-standard/` | Available |
| Task breakdown | `../task-breakdown/` | Available |
| Deployment plan | `../DEPLOYMENT_PLAN.md` | Available |
| Onboarding guide | `../ONBOARDING_GUIDE.md` | Available |
| Development scenarios | `../DEVELOPMENT_SCENARIO_GUIDE.md` | Available |
| E2E testing | `../E2E_TESTING.md` | Planned; Playwright not installed |
| Troubleshooting guide | `../TROUBLESHOOTING_GUIDE.md` | Available |

## Reading Order

1. Overview and architecture.
2. Module definitions and data model.
3. Security, NFR, and auth.
4. Integrations and environment.
5. Ad-hoc docs 12 to 15 for the cross-cutting rules.

## Source of Truth

| Topic | Document |
| --- | --- |
| Ticket transitions | `06-data-model.md` section 6.4 |
| Workflow execution | `12-workflow-engine.md` |
| Search and filters | `13-search-and-filter.md` |
| Attachments | `14-attachment-storage.md` |
| Audit | `15-audit-trail.md` |
| Auth and scope | `09-auth.md` |
| NFR targets | `08-nfr.md` |

## Open Assumptions

| Tag | Assumption |
| --- | --- |
| `[ASSUMED Q-11]` | Scale: 200 users, 50 concurrent, 1,000 tickets/month, 5 GB attachments/year |
| `[ASSUMED Q-12]` | Internal MVP target: 8 weeks after spec approval |
| `[ASSUMED Q-13]` | Success metrics and 24-month audit retention |
| `[ASSUMED Q-22]` | Notification polling every 30 seconds |
| `[ASSUMED Q-23]` | ISO 8601 dates until the BA confirms the date format |
| `[ASSUMED Q-24]` | Asia/Jakarta timezone; Admin actions follow the permission matrix |
| `[ASSUMED Q-25]` | Free text covers title, description, and ticket code |
| `[ASSUMED Q-26]` | Upload directory is `/data/uploads` in staging and production |