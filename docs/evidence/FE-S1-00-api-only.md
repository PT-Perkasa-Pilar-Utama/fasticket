# FE-S1-00: Published runtime uses the API

The user clarified that interactive demonstration code must remain local. PR #21 is closed without merging. This cleanup removes the older adapter and badge already present in the foundation, so the published application always uses the typed HTTP client with its cookie session.

Browser tests run the normal application on port 5174. Authentication and feature API responses are stubbed at the HTTP boundary by Playwright fixtures under e2e; no fixture is imported by application source or included in the production bundle. Session cleanup, effective permissions and browser-history protection remain unchanged.

The complete interactive preview is retained on the unpublished local branch demo/fe-us-01-02-04-08. It must not be merged or pushed. Functional feature revisions remain in their owning PRs.

Backend integration and server-side authorization remain separate from frontend tests using HTTP response fixtures.
