# FE-S1-08: PR 15 review follow-up

## F1: Create policy contract aligned; backend confirmation pending

The user-relayed Tech Lead requirement permits ticket creation only for User, Agent and Head of Division, with ticket.create also required. Admin is denied even with ticket.create. Section 6.2 of docs/api-specs/06-tickets.md now states this policy and the required 403 FORBIDDEN response. The existing shared TICKET_CREATOR_ROLES, UI policy and pre-POST client check already follow it.

Backend enforcement is not claimed: BE-S1-08 is not merged into the target baseline. Its owner must implement/verify the same create-only restriction and expose evidence for allowed personas plus Admin rejection. No unapproved backend branch is merged and no backend code is authored in this FE card.

## F2: Explicit dependency, not ready to merge

After synchronizing dev 70a8748, the production tickets module is still a scaffold and the API tracker lists POST /api/v1/tickets as TODO. An in-process request to the unmodified production app, POST /api/v1/tickets with multipart FormData, returned 404 NOT_FOUND. Therefore real ticket persistence, server-generated code, attachment storage/validation and server-side Admin rejection cannot be verified on this integration baseline.

Keep PR 15 unmerged and FE-S1-08 incomplete until BE-S1-08 is available on dev and its authorization policy is confirmed. Then run browser acceptance with actual auth, category/division/project options, multipart creation for all three permitted personas, returned code/clipboard, persisted attachments and invalid-type/aggregate-size rejection. Direct Admin POST with ticket.create must return 403 without inserting a ticket. Existing HTTP fixtures remain frontend regressions and are not live integration evidence. The All Ticket entry list also depends on BE-S1-09.

The PR stays open/non-draft per the user's preference, with this integration gate explicitly unchecked. No demo runtime is published. Reviewer approval remains required.
