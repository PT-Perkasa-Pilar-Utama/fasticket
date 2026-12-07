# 07 — Ticket Activity

**Version:** 0.1  
**Date:** 2026-12-07  
**Author:** Tech Lead  
**Status:** Draft for review  
**Phase:** Spec

Comments and attachments. All ticket sub-resources inherit the ticket row scope. See `01-conventions.md`, `06-tickets.md`, and `../technical-specs/14-attachment-storage.md`.

## 7.1 Comment DTO

`{ id, ticketId, body, author: { id, name, username }, createdAt }`.

## 7.2 `GET /api/v1/tickets/:id/comments`

**Purpose:** list comments on a visible ticket.

**Access:** `ticket.read` plus ticket row scope.

**Input (query):** `page`, `pageSize` (default 20, max 100), `order` (asc or desc, default asc).

**Behavior:** verify ticket visibility, return comments oldest first by default.

**Output:** `200` collection.

**Errors:** `NOT_FOUND`, `FORBIDDEN`.

**Traceability:** US-11, AC-11.01, AC-11.02; US-20.

## 7.3 `POST /api/v1/tickets/:id/comments`

**Purpose:** add a comment to a visible ticket.

**Access:** `ticket.update` plus ticket row scope.

**Input:** `{ "body": string }` (1 to 5,000 characters).

**Behavior:** verify visibility, insert comment, audit `ticket.comment_added`, emit `ticket.comment_added`. No notification in MVP because the BA notification list covers created, pending, and fixed only.

**Output:** `201` Comment DTO.

**Errors:** `VALIDATION_ERROR`, `NOT_FOUND`, `FORBIDDEN`.

**Traceability:** US-20; AC-20.01, AC-20.02 (renumbered).

## 7.4 Attachment DTO

| Field | Type | Notes |
| --- | --- | --- |
| id | uuid | |
| ticketId | uuid | |
| originalName | string | |
| mimeType | string | image/jpeg or image/png |
| sizeBytes | integer | |
| createdAt | timestamp | |

`storageKey` and `sha256` are internal and never returned.

## 7.5 `POST /api/v1/tickets/:id/attachments`

**Purpose:** add one or more images to a ticket after creation.

**Access:** `ticket.update` plus ticket row scope.

**Content type:** `multipart/form-data` with repeated `attachments` fields.

**Input:** each file JPG/JPEG/PNG; combined size with existing attachments at most 10 MB.

**Behavior:**

1. Verify ticket visibility.
2. Sniff content; reject non-JPEG/PNG (AC-08.08).
3. Sum existing and new sizes; reject above 10 MB (AC-08.09).
4. Write files with UUID keys under the ticket folder.
5. Insert metadata rows; delete files if the insert fails.
6. Audit `ticket.attachment_added`.

**Output:** `201` collection of Attachment DTOs.

**Errors:** `VALIDATION_ERROR`, `ATTACHMENT_TYPE`, `ATTACHMENT_TOO_LARGE`, `NOT_FOUND`, `FORBIDDEN`.

**Traceability:** US-08; AC-08.05, AC-08.08, AC-08.09; US-11.

## 7.6 `GET /api/v1/attachments/:id`

**Purpose:** download an attachment.

**Access:** `ticket.read` plus the parent ticket row scope.

**Input:** path `id`.

**Behavior:** load metadata and parent ticket, apply scope, stream bytes with:

- `Content-Type` from stored metadata.
- `Content-Disposition: attachment; filename="<original>"`.
- `X-Content-Type-Options: nosniff`.
- `Cache-Control: private, no-store`.

Missing or out-of-scope rows return `404 NOT_FOUND`.

**Output:** `200` binary stream.

**Errors:** `NOT_FOUND`, `FORBIDDEN`.

**Traceability:** US-11; AC-11.02, AC-11.10.