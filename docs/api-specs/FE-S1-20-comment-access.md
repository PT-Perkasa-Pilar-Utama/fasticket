# FE-S1-20 creator reply authorization handoff

10 December 2026. AC-20.02 requires the ticket creator to reply. The owner now requests the frontend/demo correction, and explicitly assigns backend changes to the teammate. This supersedes the earlier frontend-only ticket.update gating decision.

## Frontend behavior prepared for BE

Show the composer for an actor with ticket.update, or for the ticket creator with ticket.read. The creator exception compares the authenticated actor ID with ticket.createdBy.id; read access to someone else's ticket does not enable writing. Do not grant ticket.update to the default User or add a new permission merely to expose comments. Keep normal server errors and the unsent draft if POST is rejected.

## Current API limitation

BE PR #34 at 4661986 still requires ticket.update on POST /api/v1/tickets/:id/comments. Canonical 07-ticket-activity.md 7.3 therefore remains unchanged by this FE PR. Creator accounts without ticket.update will return 403 until the BE owner updates authorization and merges the comments endpoint. The local demo implements the intended creator rule; it is not live API evidence.

## Required BE follow-up

Preserve authentication, CSRF, validation, transactional insertion/audit and ticket row visibility. Allow the existing ticket.update path, plus an explicit ticket.read + createdById === actor.userId creator path. Deny unrelated users, missing read permission on the creator exception and invisible/deleted tickets. Do not broaden ticket lifecycle mutation permissions or accept client-supplied author IDs. The BE owner should update the canonical contract and test default User success, outsider denial, no-permission denial and absence of unrelated ticket.update privileges.

The current development seed includes ticket.update for User, but existing accounts and the reported local demo can lack it. The isolated FE live fixture explicitly removes that grant from User to reproduce a read/create-only account; it never changes production seed or policy. Its current-API scenario proves an Agent comment persists while a read/create-only creator's 403 leaves the draft intact and inserts no second comment. This is a truthful dependency check, not a claim of completed AC-20.02 live integration. After the BE change, update that scenario to expect the read/create-only User reply to persist with its audit. The prior artificial permission-grant evidence is superseded.
