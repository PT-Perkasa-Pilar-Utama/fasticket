# Team and Process

**Version:** 1.0  
**Date:** 2026-12-07  
**Author:** Tech Lead  
**Status:** Active  
**Phase:** Breakdown

## Team

| Placeholder | Name | Role | Track |
| --- | --- | --- | --- |
| BE1 | Mahes | Backend engineer | BE |
| FE1 | Darrel | Frontend engineer | FE |
| FE2 | Azis | Frontend engineer | FE |
| TL | Tech Lead (project owner) | Review, decisions, unblocking | Both |

No fullstack cards. A card belongs to one track and one owner.

## Work Model

1. One card = one branch = one pull request. Branch from `dev`; PR to `dev`. `main` is the primary/release branch and is promoted by the TL after verification.
2. Branch naming: `<card-id>-<short-slug>`, for example `be-s1-08-ticket-create`.
3. Commits cite the card and AC: `Refs: BE-S1-08`, `AC: AC-08.01`.
4. FE and BE cards for the same feature are joined by the API contract in `docs/api-specs/`.
5. Integration is embedded in each FE card: it must call the real endpoint, remove the mock, and prove the AC end to end.
6. The TL reviews every PR against the coding standard and the AC evidence.

## Capacity and Spillover

- Capacity: 30 dev-days (3 developers x 10 days).
- Planned: about 85 dev-days (BE 41.5, FE 43.5) after US-19 removal.
- The gap is accepted by decision Q-30. Daily triage decides which cards move to the next sprint.
- A card is never marked done without its AC evidence, tests, and review.

## Definition of Done (per card)

1. The cited AC IDs pass against the running system, with evidence in the PR.
2. Unit and integration tests cover the new rules and boundaries.
3. `bun run typecheck`, `bun run lint`, and `bun run test` pass.
4. The API operation status in `docs/api-specs/_index.md` is updated to `OK`.
5. No secret, token, or password appears in logs or code.
6. The PR is reviewed by the TL; findings are addressed.
7. Each FE card proves its AC against the real API, with no mock left in the flow.

## Status Markers

All in-scope cards are merged to `dev`. New cards start in `TODO`. Status changes:
- `WIP` when a branch exists and the card is being implemented.
- `OK` when the DoD is met and the PR is merged.
- `SCAFFOLD` for Tech Lead stubs; none in this board.
