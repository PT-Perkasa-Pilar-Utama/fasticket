# Plan Decision — Single 10-Day Sprint

| Field | Content |
| --- | --- |
| **Decision** | One sprint of 10 working days containing the full MVP scope, with spillover accepted. |
| **Date** | 2026-12-07 |
| **Question** | Q-30 |
| **Decider** | Tech Lead (project owner) |

## Reason

The Tech Lead wants one board that shows the complete MVP in a single 10-day sprint. The team is three developers, so the sprint has 30 dev-days of capacity.

## Capacity reality

| Role | Capacity | Planned |
| --- | --- | --- |
| BE1 (Mahes) | 10 dev-days | about 45 dev-days |
| FE1 (Darrel) | 10 dev-days | about 23 dev-days |
| FE2 (Azis) | 10 dev-days | about 23 dev-days |
| Total | 30 dev-days | about 90 dev-days |

The backend is the bottleneck. This plan cannot deliver every card in 10 days.

## Challenge (presented before closing)

A full-scope 10-day sprint is roughly three times over capacity. The likely outcomes are unfinished cards, compressed review, and unverified acceptance criteria. Alternatives were a 3-sprint plan, a reduced MVP slice, or a second backend engineer. The Tech Lead accepted the full-scope single sprint and the spillover.

## Consequences

- The board carries every card in `sprint-1.md`; estimates are honest, not trimmed to fit.
- `_index.md` and `team-and-process.md` state the capacity gap and the accepted spillover.
- Daily triage is required; the Tech Lead decides what moves to the next sprint.
- No card is marked done without its AC evidence, even under schedule pressure.
- If spillover becomes unacceptable, the recorded alternatives are: add BE2, extend to three 10-day sprints, or cut workflow/audit.

## Addendum (2026-12-07)

The board was rebalanced to one BE card and one FE card per US, in the BA document order. The estimate is now 45.5 BE + 47.5 FE = 93 dev-days after adding the `FE-S1-00` app shell foundation card. The capacity gap and the accepted spillover are unchanged.