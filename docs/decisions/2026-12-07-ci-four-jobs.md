# Decision — CI Simplification

| Field | Content |
| --- | --- |
| **Decision** | CI uses four always-on jobs: `quality` (Biome lint and format), `shared`, `api`, and `web`. Path filtering, the `changes` job, and the separate `ci-gate` job are removed. |
| **Date** | 2026-12-07 |
| **Question** | Q-34 |
| **Decider** | Tech Lead (project owner) |

## Reason

The path-filtered pipeline had grown into six jobs and was harder to read than the project needs. The repository is small, the code jobs are fast, and always-on jobs avoid the skipped-required-check problem that forced the extra `ci-gate`. Four jobs map directly to the four things the team reviews: root quality, shared, API, and web.

## Rejected alternatives

| Alternative | Why rejected |
| --- | --- |
| Keep path-filtered jobs plus `ci-gate` | Correct but fragmented; six jobs and a synthetic gate for a small repo. |
| One single job for everything | Simpler, but hides which track failed and serializes all checks. |
| Matrix job over the three workspaces | Compact YAML, but harder to read and less clear in the checks list. |

## Challenge (presented before closing)

Without path filters, a docs-only PR runs the shared, API, and web jobs too. The Tech Lead accepted the extra runner time because the jobs are short and the simpler pipeline is easier for the team to maintain.

## Consequences

- Branch protection requires four checks: `quality`, `shared`, `api`, and `web`.
- `pull-requests: read` is no longer needed; only `contents: read` remains.
- `dorny/paths-filter` is removed.
- Every push to `main` or `dev`, and every PR, runs all four jobs.
- The old `ci-gate` check no longer exists; any branch protection rule that required it must be updated.