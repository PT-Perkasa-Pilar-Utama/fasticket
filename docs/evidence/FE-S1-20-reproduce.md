# FE-S1-20 Round 1 live reproduction

Date: 10 December 2026. The two inputs below are published on the feature branches after this review correction is pushed. No source overlays, uncommitted fixture edits or demo files are needed. Use a disposable checkout with Docker and the pinned Bun version.

- FE branch: feat/FE-S1-20-ticket-comments, source commit e6759927d3e6aeeef76177a454fb4ac225909642.
- BE dependency branch: feat/BE-S1-19-ticket-comments, commit 466198694b017e82d3c2436cc8c9d2762a069712 (PR #34, unmodified).
- dev synchronized into the FE input: 18be344886b9000552b07de4c1c8e9ff650d17e7.
- Actual clean local integration exercised: 8fe62192e8650561632b9d1a30b395cb41332cd0; parents: ea48d52a3178dec09f985b3358e048b43b78ba9b e6759927d3e6aeeef76177a454fb4ac225909642.
- Actual tracked tree: 6232e70f7d333c8fad077918f9eb2948cfe8afb6.

From a new clone or clean disposable worktree, run these commands separately; stop if a command fails:

~~~powershell
git fetch origin dev feat/FE-S1-20-ticket-comments feat/BE-S1-19-ticket-comments
git switch --detach e6759927d3e6aeeef76177a454fb4ac225909642
git merge --no-ff --no-edit 466198694b017e82d3c2436cc8c9d2762a069712
git rev-parse HEAD
git show -s --format=%T HEAD
bun install --frozen-lockfile --linker hoisted
bun apps/web/e2e/live/run.ts fe-20.live.ts
~~~

The replay merge commit ID varies with committer metadata. Its tracked tree must equal 6232e70f7d333c8fad077918f9eb2948cfe8afb6; git merge-tree --write-tree on the two exact published inputs was verified to produce that same tree. The recorded local integration hash is provenance, not a remote ref that a reviewer must fetch. The source manifest also compares all 14 FE/fixture file hashes with the executed checkout.

Expected result: one passing diagnostic. Assigned Agent posts a real comment with audit; the read/create-only creator has no composer; direct creator and outsider POST requests return 403 without extra rows. The fixture explicitly removes the seed User update grant only in this invocation-owned PostgreSQL database. The runner cleans its database and lock. This diagnostic does not prove a successful read/create-only creator reply; follow the [merge order and BE handoff](../decisions/2026-12-10-us20-comment-access.md).
