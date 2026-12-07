# Standard Decision — Coding Profile

| Field | Content |
| --- | --- |
| **Decision** | Adopt the **baseline strict** profile: 300-line file cap with split at 250, complexity 10, no `any`, no unchecked casts, no non-null assertions, typed domain errors, TypeBox boundary validation, behaviour tests, and the CI gate. |
| **Date** | 2026-12-07 |
| **Question** | Q-31 |
| **Decider** | Tech Lead (project owner) |

## Reason

The scaffold already uses strict TypeScript, Biome, TypeBox, and behavior-focused tests. The baseline profile writes those choices down and adds the few limits the code needs to stay reviewable by a three-person team. It is strict enough to catch real defects without the file fragmentation of the stricter profile.

## Rejected alternatives

| Alternative | Why rejected |
| --- | --- |
| Strict (200/150, complexity 8, 85% coverage) | More discipline, but more files and setup time; the team is already capacity constrained. |
| Lean (400/300, complexity 15, CI only) | Faster, but larger files and looser reviews raise the cost of every later change. |
| Custom | No additional constraint was requested beyond the baseline. |

## Challenge (presented before closing)

A 300-line cap and complexity 10 can feel tight for large forms and seed scripts. The Tech Lead accepted the baseline because the first enforcement already caught a seed function at complexity 34, which was split into named helpers.

## Consequences

- Biome now enforces complexity 10, `noExplicitAny`, and `noNonNullAssertion`.
- The seed script was refactored into `seedPermissions`, `seedRoles`, `seedDivisions`, `seedProjects`, `seedCategories`, and `seedAdmin`.
- Pre-commit hooks are not installed yet; CI is the enforced gate, and the setup card adds the hooks that read the `pr-hygiene` block.
- `docs/coding-standard/` and `docs/code-review-checklist/` are the sources `lead-review` consumes.