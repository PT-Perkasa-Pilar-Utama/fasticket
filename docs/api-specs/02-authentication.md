# 02 — Authentication

**Version:** 0.1  
**Date:** 2026-12-07  
**Author:** Tech Lead  
**Status:** Draft for review  
**Phase:** Spec

All endpoints are under `/api/v1/auth`. See `01-conventions.md` for envelopes and errors.

## 2.1 `POST /api/v1/auth/register`

**Purpose:** self-registration with division selection; default role User.

**Access:** anonymous.

**Input:**

| Field | Type | Required | Notes |
| --- | --- | --- | --- |
| name | string | yes | 2 to 120 characters |
| username | string | yes | 3 to 60 characters, unique among active users |
| email | string | yes | Valid email, unique among active users |
| password | string | yes | 8 to 128 characters |
| divisionId | uuid | yes | Must be an active division |

**Behavior:**

1. Validate fields (AC-06.04).
2. Reject duplicate active username or email (AC-06.05, AC-06.06).
3. Hash the password with Argon2id.
4. Insert the user with role User and `is_active = true`.
5. Audit `user.created`.
6. Return `201`; the client redirects to login.

**Output:** `201` with `{ data: { id, username, name, email, division, role, isActive, createdAt } }`. No session is issued.

**Errors:** `VALIDATION_ERROR`, `DUPLICATE_USERNAME`, `DUPLICATE_EMAIL`, `RATE_LIMITED`.

**Traceability:** US-06, AC-06.01 to AC-06.06.

## 2.2 `POST /api/v1/auth/login`

**Purpose:** authenticate with username and password.

**Access:** anonymous.

**Input:** `{ "username": string, "password": string }`.

**Behavior:**

1. Rate limit by IP and username (SEC-38).
2. Look up an active, non-deleted user.
3. Verify Argon2id; identical error for unknown user and wrong password (SEC-39).
4. Delete any previous session token presented by the client.
5. Create a session with a 32-byte token, store SHA-256, set `expires_at` to now + 7 days.
6. Set `ft_session` HttpOnly cookie.
7. Audit success or failure.
8. Return the actor and permissions.

**Output:** `200` with `{ data: { user: {...}, permissions: ["ticket.read", ...] } }` and `Set-Cookie`.

**Errors:** `INVALID_CREDENTIALS`, `RATE_LIMITED`, `SERVICE_UNAVAILABLE`.

**Traceability:** US-07, AC-07.01, AC-07.02, AC-07.03.

## 2.3 `POST /api/v1/auth/logout`

**Purpose:** end the current session.

**Access:** authenticated.

**Input:** none.

**Behavior:** delete the session row matching the cookie hash, clear the cookie, audit `auth.logged_out`. Idempotent.

**Output:** `204`.

**Errors:** `UNAUTHENTICATED`.

**Traceability:** US-17, AC-17.01.

## 2.4 `GET /api/v1/auth/me`

**Purpose:** return the current actor, role, division, and permissions.

**Access:** authenticated.

**Input:** none.

**Behavior:** resolve the session, apply sliding expiry, return the actor. No password hash.

**Output:** `200` with `{ data: { id, username, name, email, role, division, permissions } }`.

**Errors:** `UNAUTHENTICATED`.

**Traceability:** US-07, AC-07.01.

## 2.5 `POST /api/v1/auth/forgot-password`

**Purpose:** request a reset link.

**Access:** anonymous.

**Input:** `{ "email": string }`.

**Behavior:**

1. Rate limit by email and IP.
2. Always return the same accepted response, whether the email exists or not (AC-24.03).
3. If an active user matches, create a 32-byte token, store SHA-256, expire in 30 minutes, send the email.
4. Audit `auth.password_reset_requested` only when a user matched.

**Output:** `202` with `{ data: { message: "If the email is registered, a reset link has been sent" } }`.

**Errors:** `VALIDATION_ERROR`, `RATE_LIMITED`.

**Traceability:** US-24, AC-24.02, AC-24.03, AC-24.04.

## 2.6 `POST /api/v1/auth/reset-password`

**Purpose:** set a new password from a valid reset token.

**Access:** anonymous with a valid token.

**Input:** `{ "token": string, "newPassword": string }`.

**Behavior:**

1. Hash the token and find an unused row with `expires_at > now()`.
2. Reject invalid, used, or expired tokens (AC-24.09).
3. Update the password hash.
4. Mark the token used.
5. Revoke all sessions of the user.
6. Audit `auth.password_reset_completed`.
7. Return `200`; the client redirects to login.

**Output:** `200` with `{ data: { message: "Password Reset Successfully" } }`.

**Errors:** `INVALID_OR_EXPIRED_TOKEN`, `VALIDATION_ERROR`, `RATE_LIMITED`.

**Traceability:** US-24, AC-24.05 to AC-24.11.

## 2.7 `GET /api/v1/auth/divisions`

**Purpose:** list active divisions for the anonymous registration form.

**Access:** anonymous.

**Input:** none.

**Behavior:**

1. Rate limit by IP.
2. Select active divisions (`deleted_at IS NULL`), ordered by `name` ascending.
3. Return only `id` and `name` for each division.

**Output:** `200` with `{ data: [{ id, name }] }`.

**Errors:** `RATE_LIMITED`.

**Traceability:** US-06, AC-06.01.