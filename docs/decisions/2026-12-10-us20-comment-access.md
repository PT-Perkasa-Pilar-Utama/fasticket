# US20 comment authorization and merge order

Date: 10 December 2026. FE-S1-20 / AC-20.01-02, PR #42. The owner assigns BE changes to the teammate and requires demo changes to remain local. Round 1 F1 permits retaining the canonical API gate until the creator exception is supported. This supersedes the early FE-only creator exception shipped in d849ad7.

## Current implementation

The shipped composer requires ticket.update, matching [canonical section 7.3](../api-specs/07-ticket-activity.md#73-post-apiv1ticketsidcomments). Ticket read and creator identity alone never enable submission. Existing row visibility and backend authorization remain authoritative. Default development seed includes update for User; permission-edited or existing read/create-only accounts may lack it. Never grant broad update merely to bypass the comment dependency.

The local demo can demonstrate creator replies because its in-memory handler supports that rule. Demo behavior is explicitly separate from real API readiness and is never pushed in this PR.

## Merge order and follow-up

1. The BE owner merges comments endpoint PR #34 (or its successor) into dev. GET and POST remain absent from current dev, so this FE card is not complete before that dependency lands.
2. FE PR #42 can then be merged with its current ticket.update gate. A read/create-only creator sees the list without an unusable composer.
3. A subsequent BE change must explicitly authorize ticket.read plus createdById === authenticated actor ID, preserving CSRF, ticket scope, input validation, transaction/audit, and denial for unrelated or deleted/invisible tickets. The BE owner updates the canonical contract and tests this exception without broad lifecycle editing rights.
4. Only after the supporting API and contract land may FE enable the creator exception. Re-record a successful read/create-only creator reply and audit against the published dev revision before marking full AC-20.02 done.

The current live diagnostic deliberately removes the User update grant in an isolated repository fixture. It proves no creator composer is shown, direct forbidden requests insert no extra comment, and Agent comments/audits persist. It is not evidence of a successful read/create-only User reply. Full live AC-20.02 remains pending the teammate's BE authorization work.
