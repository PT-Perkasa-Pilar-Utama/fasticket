# 10 — Integration Points

**Version:** 0.1  
**Date:** 2026-12-07  
**Author:** Tech Lead  
**Status:** Draft for review  
**Phase:** Spec

FasTicket has three external integrations: SMTP for password reset, off-box backup storage, and GitHub for CI and images. Everything else runs inside the compose stack.

## 10.1 SMTP

| Property | Value |
| --- | --- |
| Direction | Outbound API to company mail relay |
| Protocol | SMTP with STARTTLS or TLS |
| Auth | Username and password from environment |
| Sender | Fixed `SMTP_FROM`, for example `no-reply@ppu.co.id` |
| Recipient | The email on the user record only; never a request field |
| Content | Fixed reset template with a link and expiry |
| Failure mode | Request still returns `202`; failure is audited; no retry queue |
| Fallback | Operator resends from the admin surface |
| Development | Mailpit container on port 1025 |

The API must not accept user-supplied headers, subjects, or recipient addresses. The reset link is built from `APP_URL`, not from the `Host` header.

## 10.2 Backup Storage

| Property | Value |
| --- | --- |
| Direction | VPS cron to S3-compatible storage |
| Protocol | HTTPS through restic or rclone |
| Auth | Scoped access key in the host secret store |
| Content | `pg_dump`, attachment volume, compose and Nginx config |
| Encryption | Provider-side encryption at rest; restic repository password |
| Failure mode | Backup job exits non-zero and alerts the operator |
| Restore | Quarterly drill to a fresh VPS |
| Retention | 14 daily, 8 weekly, 6 monthly |

## 10.3 GitHub and GHCR

| Property | Value |
| --- | --- |
| Direction | Push and pull request events to GitHub Actions; images to GHCR |
| Auth | Repository token and GHCR token managed by GitHub |
| Content | Typecheck, lint, test, build, image push |
| Failure mode | Merge blocked by a red check; deployment waits for a green image |
| Fallback | Manual deploy from a tagged image with the same checks |

## 10.4 Monitoring and Logs

| Property | Value |
| --- | --- |
| Health probes | Host monitor calls `/healthz` every minute and `/readyz` every five minutes |
| Logs | Container stdout, rotated by Docker |
| Slow queries | PostgreSQL log for statements above 200 ms |
| Alerts | Probe failure, disk above 80%, backup failure |
| No external APM | Not introduced in MVP; revisit if latency targets are missed |

## 10.5 Integration Matrix

| Integration | Direction | Contract | Failure | Fallback |
| --- | --- | --- | --- | --- |
| SMTP | Outbound | `SMTP_HOST`, `SMTP_PORT`, TLS, fixed template | Send error | Audit, generic response, manual resend |
| Backup storage | Outbound | restic or rclone repository | Job fails | Keep local dump, alert, retry next day |
| GitHub Actions | Outbound | CI workflow and GHCR image | Red check | Manual deploy of a verified image |
| Nginx | Inbound | One domain, `/` static, `/api` proxy, 15 MB | 502 | Restart proxy, check API health |
| PostgreSQL | Internal | Connection string, migrations | Query error | 503, `/readyz` fails, restore if needed |

## 10.6 Network Policy

- Only 80 and 443 are public.
- SSH is key-only and limited to operators.
- The API and database are not published; they communicate on the compose network.
- Outbound access is limited to the SMTP relay, backup storage, and package or image registries.
- No inbound webhook endpoint exists in MVP.

## 10.7 Deliberately Absent Integrations

| Integration | Reason |
| --- | --- |
| SSO or LDAP | Internal MVP uses username and password; revisit if IT requires directory login |
| Payment gateway | No billing in scope |
| SMS or push | In-app notifications only |
| Object storage | Local volume at the stated attachment volume |
| Search service | PostgreSQL trigram search |
| Analytics SDK | Privacy and no stated need |