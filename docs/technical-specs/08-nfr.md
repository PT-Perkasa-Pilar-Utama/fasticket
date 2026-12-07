# 08 — Non-Functional Requirements

**Version:** 0.1  
**Date:** 2026-12-07  
**Author:** Tech Lead  
**Status:** Draft for review  
**Phase:** Spec

## 8.1 Targets

| Concern | Target | Source |
| --- | --- | --- |
| Availability | 99.5% per month during business hours | Single VPS, internal tool (Gate 0.7) |
| Read latency | p95 under 300 ms for list and detail APIs | List/detail ACs |
| Write latency | p95 under 500 ms for ticket mutations | Ticket ACs |
| Page load | LCP under 2 s on the internal network | SPA build |
| Concurrency | 50 concurrent users | `[ASSUMED Q-11]` |
| Volume | 1,000 tickets per month | `[ASSUMED Q-11]` |
| Attachment storage | 5 GB per year | `[ASSUMED Q-11]` |
| Recovery point | RPO 24 hours | Daily backup |
| Recovery time | RTO 4 hours | Restore drill |
| Audit retention | 24 months | `[ASSUMED Q-13]` |
| Notification freshness | 30 seconds | `[ASSUMED Q-22]` |
| Pagination | 6 tickets per page | AC-09.05 |
| Recent tickets | 10 rows | AC-15.02 |

## 8.2 Capacity Math

| Item | Calculation | Result |
| --- | --- | --- |
| Tickets per day | 1,000 / 22 working days | about 45 |
| Peak writes | 50 users, 10% concurrent writes | 5 writes/second |
| Row growth per year | 12,000 tickets plus comments and audit | under 500 MB |
| Attachment growth per year | 5 GB | fits a 40 GB VPS with database and logs |
| Session rows | 200 users, 1 session each | trivial |
| Audit rows per year | about 100,000 | indexed, 24-month retention |

## 8.3 Latency Budgets

| Path | Budget |
| --- | --- |
| Session lookup | 5 ms |
| Permission lookup | 5 ms |
| Ticket list query | 80 ms |
| Ticket detail with comments | 120 ms |
| Ticket create with code and notification | 200 ms |
| Dashboard aggregates | 200 ms |
| Attachment metadata download | 50 ms plus file stream |

## 8.4 Availability and Recovery

- Single VPS, no automatic failover. The 99.5% target is a business-hours target, not an HA claim.
- Docker restart policies restart the API and proxy after a crash.
- Daily `pg_dump` plus attachment snapshot to off-box storage.
- Retention: 14 daily, 8 weekly, 6 monthly.
- A restore drill runs before the first production release and quarterly after.
- RTO 4 hours assumes a working backup, a fresh VPS, and the compose deployment.

## 8.5 Scalability Triggers

| Trigger | Action |
| --- | --- |
| More than 100 concurrent users | Move rate limiting to PostgreSQL or Redis; review connection pool |
| More than 10,000 tickets per month | Partition audit and tickets by month; review indexes |
| More than 20 GB attachments | Move to S3-compatible object storage |
| API p95 above target for a week | Profile queries; add indexes; review N+1 |
| More than one API instance | Shared rate limiter and session cleanup coordination |

## 8.6 Measurement

- `/healthz` probed every minute by the host monitor.
- `/readyz` checked after deploy and every five minutes.
- Slow query log enabled above 200 ms.
- Weekly review of p95 latency and error rate from container logs.
- Monthly review of capacity against the assumptions above.

## 8.7 Data Retention

| Data | Retention |
| --- | --- |
| Tickets and comments | Indefinite while active; archived tickets retained |
| Audit logs | 24 months, then monthly cleanup |
| Sessions | Deleted on expiry or logout |
| Password reset tokens | Deleted after use or expiry |
| Notifications | 12 months, then cleanup |
| Backups | 14 daily, 8 weekly, 6 monthly |
| Uploaded files | Life of the ticket plus backup retention |