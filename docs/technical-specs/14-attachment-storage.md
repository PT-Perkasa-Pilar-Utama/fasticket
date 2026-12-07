# 14 — Attachment Storage

**Version:** 0.1  
**Date:** 2026-12-07  
**Author:** Tech Lead  
**Status:** Draft for review  
**Phase:** Spec

This document is the single source of truth for ticket attachments. Other documents cite it instead of restating the rules.

## 14.1 Concern

A ticket may include multiple JPG, JPEG, or PNG files with a combined size of at most 10 MB. Files must be validated, stored safely, downloadable only by users who can see the ticket, and included in backups.

## 14.2 Decision Matrix

| Concern | Decision | Rationale |
| --- | --- | --- |
| Storage | Local volume under `UPLOAD_DIR` | 10 MB files, single VPS, no object-storage need |
| Metadata | `ticket_attachments` table | Query, scope, integrity, cleanup |
| File name | UUID plus sniffed extension | No path traversal, no collisions |
| Type check | Sniff content, not only the declared MIME | Blocks renamed executables |
| Size | 10 MB combined per request | AC-08.05, AC-08.08, AC-08.09 |
| Types | image/jpeg, image/png | BA rule |
| Download | Authenticated route with row scope | No public static files |
| Headers | `Content-Disposition: attachment`, `nosniff` | Avoid inline execution |
| Backup | Volume included in the daily off-box backup | Restore must include files |
| Orphans | Cleanup job for files without metadata | Failed transactions must not leak disk |

## 14.3 Upload Flow

1. The client submits multipart form data to `POST /api/tickets/:id/attachments`, or includes files in the create-ticket request.
2. Nginx allows at most 15 MB; the API enforces 10 MB total.
3. The API checks the ticket exists and the actor has `ticket.update` plus row scope.
4. Each file is sniffed with `file-type`; only JPEG and PNG are accepted.
5. The API writes the file to `UPLOAD_DIR/<ticketId>/<uuid>.<ext>`.
6. The API inserts one metadata row and returns it.
7. If the database insert fails, the file is deleted.

## 14.4 Download Flow

1. `GET /api/attachments/:id`.
2. Load the attachment and its ticket.
3. Apply the ticket scope predicate for the actor.
4. Stream the file with the original name, stored MIME type, and `Content-Disposition: attachment`.
5. Missing or out-of-scope attachments return 404, not 403, to avoid revealing existence.

## 14.5 Storage Layout

~~~text
$UPLOAD_DIR/
└─ <ticketId>/
   ├─ <uuid>.jpg
   └─ <uuid>.png
~~~

The original file name is metadata only. The storage key is relative and never contains user input.

## 14.6 Performance

| Operation | Target |
| --- | --- |
| 10 MB upload on LAN | under 2 seconds |
| Metadata write | under 20 ms |
| Download stream | starts within 100 ms |
| Cleanup job | weekly, off-peak |

## 14.7 Security

- Only authenticated users with ticket access can download.
- Files are never served by Nginx static paths.
- `X-Content-Type-Options: nosniff` is always set.
- SVG, HTML, PDF, and archives are rejected even if renamed.
- No antivirus scan in MVP; this is a residual risk recorded in `07-security.md`.
- A ticket cannot exceed the 10 MB combined limit, even across multiple requests.

## 14.8 Component Contract

~~~ts
export interface AttachmentStore {
  put(ticketId: string, file: File): Promise<{ storageKey: string; sha256: string; size: number }>;
  get(storageKey: string): Promise<ReadableStream>;
  delete(storageKey: string): Promise<void>;
}
~~~

Adapters: `LocalAttachmentStore` in production and development; `MemoryAttachmentStore` in tests.

## 14.9 What This Does NOT Do

- No image resizing, thumbnails, or previews.
- No S3 or CDN.
- No versioning or replacement; a new upload is a new attachment.
- No virus scanning.
- No public share links.
- No HEIC, GIF, or PDF support.

## 14.10 Cross-References

| Concern | Source |
| --- | --- |
| Ticket model | `06-data-model.md` section 6.3 |
| Upload ACs | AC-08.05, AC-08.08, AC-08.09 |
| Visibility | `09-auth.md` section 9.2 |
| Security controls | `07-security.md` section 7.5 |
| Backup | `10-integrations.md` section 10.2 |

## 14.11 Open Follow-Ups

1. `[ASSUMED Q-26]` `UPLOAD_DIR` is `/data/uploads` in staging and production.
2. Add antivirus scanning if IT requires it.
3. Revisit object storage above 20 GB.