# FE-S1-01: PR 12 Round 1 follow-up

Historical status. The missing catalog/development-environment observations below are superseded by [Round 2 live integration](FE-S1-01-round-2.md).

Review baseline: 4232b6b. Current integration baseline: dev 2ef3bbf (BE-S1-01 merged through PR 1). App-shell cleanup PR 22 remains a prerequisite; demo runtime is excluded from this feature branch.

## F1: Server-backed user collection

The Users client now uses the actual Eden App route exported by BE-S1-01, preserves collection metadata, and requests seven rows for the selected page. Search, division, sort and order are sent to the server; applying filters resets the page in the same reactive batch. Pagination displays the server total and page size. No flattened client collection or local slicing determines the displayed total.

The division filter loads its catalog independently of the visible user page. After deletion reduces the server page count, the screen requests the last valid page. Missing pagination metadata is shown as a load error rather than inferred from the returned row count.

Regression evidence: e2e/users-pagination.spec.ts covers a server-reported 105-user collection, direct access to page 15 and account 105, server filters with a reset to page 1, deletion of the last item on the final page, and missing metadata. The browser verifies pageSize=7 requests and the server total; it does not download 100 users and slice them locally. These are HTTP fixture checks of frontend behavior, not database evidence.

## F2: Integration remains pending

BE-S1-01 is now implemented in dev; the old review statement that the Users module is empty no longer applies. The FE client is typed directly from that implementation. Duplicate username/email field clearing now uses stable backend error codes and preserves the backend's Indonesian message.

On 2026-12-08, an in-process probe of the unmodified production app returned:

| Request without a session cookie | HTTP | Error code |
| --- | --- | --- |
| GET /api/v1/users | 401 | UNAUTHENTICATED |
| GET /api/v1/auth/me | 404 | NOT_FOUND |
| GET /api/v1/divisions | 404 | NOT_FOUND |
| GET /api/v1/roles | 404 | NOT_FOUND |

The API tracker also lists auth/me, roles and divisions as TODO. Docker is installed locally, but its daemon is not running. No authenticated browser-to-database CRUD or persistence check has been completed. Frontend HTTP stubs are explicitly insufficient to close F2. No API or database implementation is added by this FE revision.

PR 12 must remain unmerged and the card must remain incomplete until the missing backend dependencies and a non-production database are available. Then verify authenticated list/pagination, create with default and explicit role, edit with persisted division, duplicate username/email feedback, disabled self-delete, linked-ticket rejection, deletion/session revocation and audit against real endpoints. Confirm persistence by reloading and reading the created/updated record through GET /users/:id. Server-side enforcement and audit remain backend acceptance evidence.

## Verification

Standalone PR branch: 15 Playwright checks passed, including the three F1 regressions. All 21 workspace unit tests passed. Typecheck and production build passed. Official Biome WASM 2.6.10 reported no errors or format differences; the native executable is blocked locally by Windows Application Control. Browser fixture checks are separate from the production-route availability probe and pending full integration. See the PR for CI status.
