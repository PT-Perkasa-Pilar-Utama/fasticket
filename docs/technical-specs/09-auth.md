# 09 — Authentication and Authorization

**Version:** 0.1  
**Date:** 2026-12-07  
**Author:** Tech Lead  
**Status:** Draft for review  
**Phase:** Spec

## 9.1 Authentication

Username and password only. Login returns an opaque session token in a cookie. There is no JWT and no external identity provider.

### Session

| Property | Value |
| --- | --- |
| Token | 32 random bytes, base64url |
| Storage | SHA-256 hash in `sessions.token_hash` |
| Cookie | `ft_session`, HttpOnly, Secure in production, SameSite=Lax, path `/` |
| TTL | 7 days, sliding; extend when less than 50% remains |
| Revocation | Logout deletes one; reset, password change, role change, and user delete revoke all |
| IP and agent | Recorded for diagnostics, not used as an authentication factor |
| Cleanup | Expired rows deleted by a scheduled job |

The raw token never appears in the database, logs, or audit rows.

### Password

- Argon2id via `Bun.password.hash`.
- Minimum 8 characters, maximum 128.
- No forced composition rules; length and hashing matter more.
- Password change revokes all sessions.

### Login Flow

~~~mermaid
sequenceDiagram
  participant B as Browser
  participant A as API
  participant D as Database
  B->>A: POST /api/auth/login {username, password}
  A->>A: rate limit check
  A->>D: user + credential by username (active, not deleted)
  A->>A: Argon2id verify
  alt invalid
    A-->>B: 401 INVALID_CREDENTIALS
  else valid
    A->>D: insert session hash, delete old session
    A-->>B: Set-Cookie ft_session
  end
~~~

### Registration

- Fields: full name, username, email, password, division.
- Role is always the default User role; the client cannot choose a role.
- Username and email unique among active users.
- Division must exist and be active.
- The account is active immediately; no email verification in MVP.

### Password Reset

1. `POST /api/auth/forgot-password` with an email.
2. Always return `202` with "If the email is registered, a reset link has been sent".
3. If the email matches an active user, create a 32-byte token, store its SHA-256 hash, expiring in 30 minutes.
4. Send `APP_URL/reset-password?token=...` through SMTP.
5. `POST /api/auth/reset-password` validates the hash, ensures `used_at` is null and `expires_at` is in the future, updates the password, sets `used_at`, and revokes all sessions.
6. Reusing the link returns `422 INVALID_OR_EXPIRED_TOKEN`.

## 9.2 Authorization Model

Two layers:

1. **Permission guard**: `requirePermission(module, action)` checks the role's permission matrix loaded from `role_permissions`.
2. **Row scope**: one helper builds the SQL predicate for the actor. It is mandatory on list, detail, dashboard, ticket-code search, and attachment download.

### Permission Matrix

| Module | Actions |
| --- | --- |
| ticket | create, read, update, delete, assign_member, set_priority |
| workflow | create, read, update, delete, execute |
| division | create, read, update, delete |
| project | create, read, update, delete |
| category | create, read, update, delete |
| user | create, read, update, delete, assign_role |
| role | create, read, update, delete, assign_permission |

### Role Defaults (seed only)

| Role | Seed permissions |
| --- | --- |
| Admin | all |
| Head of Division | ticket create/read/update, assign_member, set_priority; workflow read; organization read; user read; role read |
| Agent | ticket create/read/update; organization read |
| User | ticket create/read/update; organization read |

The matrix is dynamic and editable by Admin. The seed exists so development has a working system; it is not a production policy. Changes revoke sessions of affected users so permissions cannot remain stale.

### Row Scope

| Role | Visible tickets |
| --- | --- |
| Admin | all |
| Head of Division | destination division equals the user's division, or creator equals the user |
| Agent | assignee equals the user, or creator equals the user |
| User | creator equals the user |

The same predicate applies to comments, attachments, dashboard aggregates, and ticket-code lookup. A direct ID from the client never bypasses it.

## 9.3 Ticket Action Authorization

| Action | Guard |
| --- | --- |
| Create | ticket.create; destination division exists |
| Read list/detail | ticket.read plus row scope |
| Comment | ticket.read plus row scope |
| Assign | ticket.assign_member and actor is Head of Division of the destination division, or Admin |
| Set priority | ticket.set_priority and actor is Head of Division of the destination division, or Admin |
| Pending / resume / fixed | ticket.update, actor is assignee, Head of Division of the destination division, or Admin, and the state machine allows |
| Confirm Done | actor is the ticket creator, state is Fixed |
| Delete ticket | ticket.delete and actor is Admin; soft delete |
| Download attachment | ticket.read plus row scope |

## 9.4 Errors

| Code | HTTP | Meaning |
| --- | --- | --- |
| INVALID_CREDENTIALS | 401 | Wrong username or password |
| UNAUTHENTICATED | 401 | Missing or expired session |
| FORBIDDEN | 403 | Missing permission |
| NOT_FOUND | 404 | Missing row or outside row scope |
| INVALID_TRANSITION | 422 | Illegal state move |
| INVALID_OR_EXPIRED_TOKEN | 422 | Reset token invalid, used, or expired |
| RATE_LIMITED | 429 | Too many attempts |
| VALIDATION_ERROR | 422 | Field-level validation |

## 9.5 Audit Events

`auth.login_succeeded`, `auth.login_failed`, `auth.logged_out`, `auth.password_reset_requested`, `auth.password_reset_completed`, `user.created`, `user.updated`, `user.deleted`, `role.created`, `role.updated`, `role.deleted`, `role.permissions_changed`.

Each event records actor, entity, IP, user agent, and time. Failed login records the attempted username, never the password.

## 9.6 Trust Boundary

The API trusts forwarded headers only when `TRUST_PROXY=true` and the API is reachable only through Nginx. Direct API exposure requires `TRUST_PROXY=false`. Nginx overwrites `X-Real-IP`, `X-Forwarded-For`, and `X-Forwarded-Proto` on every request.