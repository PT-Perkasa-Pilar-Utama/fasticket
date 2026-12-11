# 09 — Notifications

**Version:** 0.1  
**Date:** 2026-12-07  
**Author:** Tech Lead  
**Status:** Draft for review  
**Phase:** Spec

In-app notifications for the current user. All endpoints are under `/api/v1/notifications`. See `01-conventions.md` and `../technical-specs/05-module-definitions.md` section 5.6.

## 9.1 Notification DTO

| Field | Type | Notes |
| --- | --- | --- |
| id | uuid | |
| type | enum | ticket_created, ticket_assigned, ticket_pending, ticket_fixed, ticket_done, ticket_reopened |
| title | string | |
| body | string or null | |
| ticketId | uuid or null | |
| ticketCode | string or null | Display convenience |
| readAt | timestamp or null | Null means unread |
| createdAt | timestamp | |

## 9.2 `GET /api/v1/notifications`

**Purpose:** list the current user's notifications.

**Access:** authenticated; own rows only.

**Input (query):** `page`, `pageSize` (default 20, max 100), `unreadOnly` (boolean, default false).

**Behavior:** select `user_id = actor.id`, newest first.

**Output:** `200` collection.

**Errors:** `UNAUTHENTICATED`, `VALIDATION_ERROR`.

**Traceability:** US-14, AC-14.01, AC-14.02.

## 9.3 `GET /api/v1/notifications/unread-count`

**Purpose:** unread badge count.

**Access:** authenticated; own rows only.

**Input:** none.

**Behavior:** count `read_at IS NULL` for the actor.

**Output:** `200` with `{ data: { count: 2 } }`.

**Errors:** `UNAUTHENTICATED`.

**Traceability:** US-14, AC-14.01.

## 9.4 `POST /api/v1/notifications/read-all`

**Purpose:** mark all of the current user's notifications as read when the panel opens.

**Access:** authenticated; own rows only.

**Input:** none.

**Behavior:** set `read_at = now()` where null; return the number updated.

**Output:** `200` with `{ data: { updated: 3 } }`.

**Errors:** `UNAUTHENTICATED`.

**Traceability:** US-14; read state is `[ASSUMED Q-22]` because the BA does not specify it.

## 9.5 `POST /api/v1/notifications/:id/read`

**Purpose:** mark one notification as read.

**Access:** authenticated; own row only.

**Input:** path `id`.

**Behavior:** set `read_at` if null; idempotent.

**Output:** `200` Notification DTO.

**Errors:** `NOT_FOUND`, `UNAUTHENTICATED`.

**Traceability:** US-14; read state is `[ASSUMED Q-22]`.

## 9.6 Polling

The client calls `GET /api/v1/notifications/unread-count` every 30 seconds and refetches on window focus. There is no websocket or SSE endpoint in MVP.