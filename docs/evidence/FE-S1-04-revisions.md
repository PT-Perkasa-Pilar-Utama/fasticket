# FE-S1-04: Project ID and feedback revisions

The published table preserves the identifier returned by the API. The HTTP fixture returns a UUID for a newly created project; the acceptance flow verifies that exact response format. Readable local preview IDs remain confined to the unpublished demo branch.

Success notifications dismiss after 3000 milliseconds and have a close icon at the top right. The project acceptance flow verifies manual dismissal and existing date/deletion guards.
