# 03 — Users

**Version:** 0.1  
**Date:** 2026-12-07  
**Author:** Tech Lead  
**Status:** Draft for review  
**Phase:** Spec

All endpoints are under `/api/v1/users`. Admin only. See `01-conventions.md`.

## 3.1 User DTO

| Field | Type | Notes |
| --- | --- | --- |
| id | uuid | |
| username | string | |
| name | string | |
| email | string | |
| division | object | `{ id, name }` |
| role | object | `{ id, name }` |
| isActive | boolean | |
| createdAt | timestamp | |
| updatedAt | timestamp | |

`passwordHash` is never returned.

## 3.2 `GET /api/v1/users`

**Purpose:** list active users.

**Access:** Admin; `user.read`.

**Input (query):**

| Field | Type | Required | Notes |
| --- | --- | --- | --- |
| q | string | no | Matches username, name, email |
| roleId | uuid | no | Filter |
| divisionId | uuid | no | Filter |
| isActive | boolean | no | Filter |
| page, pageSize | integer | no | Default 1, 20; max 100 |
| sort | string | no | username, name, createdAt |
| order | string | no | asc, desc |

**Behavior:** select active users (`deleted_at IS NULL`), apply filters, paginate, join division and role names.

**Output:** `200` collection of User DTOs.

**Errors:** `FORBIDDEN`, `VALIDATION_ERROR`.

**Traceability:** US-01, AC-01.01.

## 3.3 `POST /api/v1/users`

**Purpose:** create a user from the admin screen.

**Access:** Admin; `user.create`.

**Input:**

| Field | Type | Required | Notes |
| --- | --- | --- | --- |
| username | string | yes | Unique among active |
| name | string | yes | |
| email | string | yes | Unique among active |
| password | string | yes | 8 to 128 |
| divisionId | uuid | yes | Active division |
| roleId | uuid | no | Defaults to User (AC-01.13) |

**Behavior:** validate, hash, insert, audit `user.created`, return `201`.

**Output:** `201` User DTO.

**Errors:** `VALIDATION_ERROR`, `DUPLICATE_USERNAME`, `DUPLICATE_EMAIL`, `FORBIDDEN`.

**Traceability:** US-01, AC-01.02, AC-01.03, AC-01.11, AC-01.13, AC-01.15, AC-01.16.

## 3.4 `GET /api/v1/users/:id`

**Purpose:** read one user for the edit modal.

**Access:** Admin; `user.read`.

**Behavior:** return active user or 404.

**Output:** `200` User DTO.

**Errors:** `NOT_FOUND`, `FORBIDDEN`.

**Traceability:** US-01, AC-01.05.

## 3.5 `PATCH /api/v1/users/:id`

**Purpose:** update profile fields, division, role, or active flag.

**Access:** Admin; `user.update`.

**Input:** any of `username`, `name`, `email`, `divisionId`, `roleId`, `isActive`. Password is not editable here.

**Behavior:**

1. Validate unique username and email among other active users.
2. Update fields.
3. If role or active flag changes, revoke all sessions of that user.
4. Audit `user.updated`.
5. Return the updated DTO.

**Output:** `200` User DTO.

**Errors:** `VALIDATION_ERROR`, `DUPLICATE_USERNAME`, `DUPLICATE_EMAIL`, `NOT_FOUND`, `FORBIDDEN`.

**Traceability:** US-01, AC-01.06, AC-01.07.

## 3.6 `DELETE /api/v1/users/:id`

**Purpose:** archive a user.

**Access:** Admin; `user.delete`.

**Behavior:**

1. Reject deleting self (AC-01.12).
2. Reject if the user created or was assigned any ticket (AC-01.14).
3. Set `deleted_at`, `is_active = false`.
4. Revoke all sessions.
5. Audit `user.deleted`.
6. Return `204`.

**Output:** `204`.

**Errors:** `SELF_DELETE_FORBIDDEN`, `USER_HAS_TICKETS`, `NOT_FOUND`, `FORBIDDEN`.

**Traceability:** US-01, AC-01.08 to AC-01.10, AC-01.12, AC-01.14.