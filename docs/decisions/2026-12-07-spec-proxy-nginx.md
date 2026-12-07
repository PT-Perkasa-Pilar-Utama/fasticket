# Spec Decision — Production Reverse Proxy (Nginx)

| Field | Content |
| --- | --- |
| **Decision** | Production uses **Nginx** as the single reverse proxy for one domain: `/` serves the SolidJS build, `/api` proxies to Elysia. Upload limit is **15 MB**. `infra/Caddyfile` is optional local development only. |
| **Date** | 2026-12-07 |
| **Question** | Q-21 |
| **Decider** | Tech Lead (project owner) |

## Supersedes

This decision supersedes the **Caddy** part of Gate 0.7 (Docker Compose on one VPS). Hosting, environments, backups, and the single-VPS trade-off remain unchanged.

## Reason

The Tech Lead requires Nginx as the production proxy with one domain and a single upload limit above the 10 MB attachment total. Nginx is the standard reverse proxy in the target operations environment, and the team wants the frontend and API behind the same origin so cookies stay first-party and CORS is minimal.

## Decision detail

- `infra/nginx.conf`:
  - `client_max_body_size 15m`.
  - `location /api/` proxies to `api:3000` without stripping the `/api` prefix.
  - `location /` uses `try_files $uri $uri/ /index.html` for the SPA.
  - `/assets/` is cached for one year with immutable headers.
  - `/healthz` and `/readyz` are proxied for monitoring.
  - `X-Real-IP`, `X-Forwarded-For`, `X-Forwarded-Proto`, and `Host` are set by Nginx, never trusted from the client.
- `infra/nginx.ssl.conf.example` documents the production TLS server block; certificates come from certbot or the hosting provider, with automated renewal.
- `infra/Caddyfile` stays as an optional local-development proxy and is not mounted by compose.
- The API container is only on the compose network (`expose`, not `ports`), so forwarded headers cannot be spoofed from outside.
- `TRUST_PROXY=true` is set in compose; the API reads the client address from the proxy headers only when this flag is on.

## Rejected alternatives

| Alternative | Why rejected |
| --- | --- |
| Caddy | Automatic TLS is simpler, but the Tech Lead requires Nginx for production operations. |
| Managed PaaS proxy | Less control and recurring cost; conflicts with the single-VPS decision. |
| Two domains (app + api) | Breaks first-party cookies and complicates CORS; the user asked for one domain. |

## Challenge (presented before closing)

Nginx requires explicit certificate management, renewal, and correct forwarded-header handling. A misconfigured trust boundary lets a client spoof its IP, weakening session and rate-limit controls. The Tech Lead accepted Nginx with the API kept off the public network and `TRUST_PROXY` enabled only behind the proxy.

## Consequences

- TLS renewal is an operational task owned by the deployment plan.
- HSTS is enabled only after TLS is verified.
- `TRUST_PROXY` must be false when the API is exposed directly.
- The upload limit is 15 MB at the proxy, while the application still enforces the 10 MB total attachment rule.