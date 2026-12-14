# Release Gates

**Status:** Active
**Last reviewed:** 2026-12-14

The MVP may face the internal network only when every internal gate is green and every external gate is explicitly accepted by the Tech Lead. A gate is not "done" because a document says so; it is done when the command or artifact exists.

## Internal gates

| Gate | Command or artifact | Pass condition | Status |
| --- | --- | --- | --- |
| Quality suite | `bun run check` | Exit 0: typecheck, lint, shared/API/web tests, web build | Green on the release branch |
| Integration suite | `bun run --cwd apps/api test:integration` | Exit 0 against disposable PostgreSQL | Requires Docker on the gate host |
| Live E2E | `bun run --cwd apps/web test:e2e:live` | 0 failed, 0 flaky against disposable PostgreSQL, real API, real web | Green on `dev` after the fixture fix |
| API image | `docker build -f infra/api.Dockerfile --target runtime .` | Image builds; `docker run --rm <image> id` shows uid 10001 | Green |
| Migration image | `docker build -f infra/api.Dockerfile --target migrate .` | Image builds and contains `drizzle-kit` | Green |
| Base compose | `docker compose -f infra/compose.yaml config` | Exit 0 | Green |
| Production compose | `docker compose --profile tools -f infra/compose.yaml -f infra/compose.prod.yaml config` | Exit 0 with required values | Green |
| TLS config | `nginx -t` with a certificate and `nginx.ssl.conf` | Syntax OK | Green |
| API tracker | `docs/api-specs/_index.md` | No `TODO` remains; Workflow is `OUT-OF-SCOPE` | Green |
| AC evidence | Review workspace (outside the repository) | 139 in-scope `AC-*.png`, no US-19 folder | Green |

## External gates

| Gate | Owner | Evidence | Status |
| --- | --- | --- | --- |
| VPS provisioned (2 vCPU, 4 GB RAM, 40 GB SSD) | Ops | Host inventory | Pending: `Q-08`, `TL-S1-08` |
| DNS for staging and production | Ops | `dig` output | Pending: `Q-09`, `TL-S1-08` |
| TLS certificate and renewal | Ops | `openssl s_client` and renewal log | Pending: `Q-09`, `TL-S1-08` |
| SMTP relay, SPF, DKIM | IT | Test reset email headers | Pending: `Q-09`, `TL-S1-08` |
| Off-box backup bucket | Ops | Restore drill log | Pending: `Q-08`, `TL-S1-08` |
| Staging deploy and smoke test | Tech Lead + Ops | `curl` output and compose `ps` | Pending: `TL-S1-08` |
| Backup/restore drill | Ops | Restored `/readyz` and smoke test | Pending: `TL-S1-08` |
| BA UAT sign-off | BA | Signed checklist | Pending: `TL-S1-08` |

## Sign-off

| Role | Name | Date | Signature or comment |
| --- | --- | --- | --- |
| Tech Lead |  |  |  |
| Backend |  |  |  |
| Frontend |  |  |  |
| BA |  |  |  |
| Ops |  |  |  |

The table stays empty until the release owner signs it. Do not pre-fill a signature.

## Residual risks accepted for the MVP

| Risk | Reason | Revisit trigger |
| --- | --- | --- |
| No MFA | Internal MVP, small user base | Company policy or first external user |
| In-memory rate limit | Single API instance | Scaling to more than one API replica |
| No antivirus on uploads | JPEG/PNG only, authenticated download | IT requirement or first suspicious upload |
| No image signing | Single-VPS deploy from a private registry or local build | Multi-host deploy or supply-chain requirement |
| No WAF | Nginx + application guards | Public internet exposure beyond the company network |
| No SOC 2 / ISO 27001 | Out of product scope | Customer or audit requirement |