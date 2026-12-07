# Decision — Branch Model

| Field | Content |
| --- | --- |
| **Decision** | `main` is the primary/release branch; `dev` is the daily integration branch. Cards branch from `dev` and open PRs against `dev`; the Tech Lead promotes `dev` to `main` after verification. |
| **Date** | 2026-12-07 |
| **Question** | Q-32 |
| **Decider** | Tech Lead (project owner) |

## Reason

The Tech Lead wants two branches with `main` remaining the primary branch. A separate `dev` branch keeps daily card work away from the release branch while the team runs one 10-day sprint. `main` stays the stable reference and the GitHub default branch.

## Rejected alternatives

| Alternative | Why rejected |
| --- | --- |
| Single `main` | Simpler, but every card merge would land on the release branch immediately. |
| Gitflow with release branches | More ceremony than a three-person team needs for one sprint. |
| Trunk-based with feature flags | Requires flag infrastructure and discipline the project does not have yet. |

## Challenge (presented before closing)

Two branches add merge overhead and `main` can drift if promotion is irregular. The Tech Lead accepted this with the rule that `dev` is promoted only after `bun run check` and the card evidence are green, and both branches are protected.

## Consequences

- `dev` is created from `main` at the current baseline.
- `main` remains the GitHub default branch.
- Cards branch from `dev`; PRs target `dev`.
- The Tech Lead promotes `dev` to `main` after a verified checkpoint.
- Branch protection should require PR and CI on both branches.