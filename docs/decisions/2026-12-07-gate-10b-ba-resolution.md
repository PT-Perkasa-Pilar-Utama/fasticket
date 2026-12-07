# Gate 0.10b — BA Finding Resolution

| Field | Content |
| --- | --- |
| **Decision** | Close blocking findings F-01–F-04 by renumbering the US/AC trace and recording tagged assumptions for the missing business context. |
| **Date** | 2026-12-07 |
| **Question** | Q-10b |
| **Decider** | Tech Lead (project owner) |

## Reason

The defects are numbering and missing-context problems, not disagreements about behavior. Renumbering restores a unique US → AC trace, and the missing business context can be carried as visible assumptions instead of silently inventing facts. This lets the Spec phase start without guessing at requirements.

## US / AC renumbering (F-02, F-03)

| Story | New ID | Acceptance criteria |
| --- | --- | --- |
| Workflow Management | US-19 | AC-19.01 – AC-19.12 |
| Memberi Komentar pada Tiket | US-20 | AC-20.01 – AC-20.02 |
| Pending dan Lanjutkan Pengerjaan | US-21 | AC-21.01 – AC-21.04 |
| Menandai Tiket Fixed | US-22 | AC-22.01 – AC-22.02 |
| Konfirmasi Penyelesaian Tiket | US-23 | AC-23.01 – AC-23.04 |
| Lupa dan Reset Password | US-24 | AC-24.01 – AC-24.11 |

The old duplicate IDs `AC-19.01/19.02` for comments become `AC-20.01/20.02`. All later AC groups shift by one so the suffix always matches the story number.

## Missing criteria (F-04)

`AC-11.05` – `AC-11.09` are treated as intentionally deleted. The gap stays visible in the document; no replacement criteria are invented.

## Accepted assumptions (F-01)

| Tag | Assumption | Review trigger |
| --- | --- | --- |
| `[ASSUMED Q-11]` | Scale: up to 200 registered users, 50 concurrent users, 1,000 tickets per month, 5 GB attachment storage per year | After 30 days of production usage, or earlier if metrics exceed the assumption |
| `[ASSUMED Q-12]` | Timeline: no external deadline; internal MVP target is 8 weeks after spec approval | At sprint planning |
| `[ASSUMED Q-13]` | Success metrics: median first response under 1 business day; at least 80% of tickets resolved within the agreed SLA; at least 90% weekly active staff users; 100% of auth/ticket/role events audited | At the first monthly review |

These are assumptions, not BA-approved facts. They are written into the business docs with their tags and must be replaced when the BA supplies real numbers.

## Challenge (presented before closing)

Wrong scale numbers can change database sizing, backup volume, and VPS capacity. The Tech Lead accepted the tagged assumptions because the architecture is a single-VPS modular monolith that can be resized without a rewrite; the assumptions have explicit review triggers.

## Consequences

- Spec and API documents may cite the corrected US/AC IDs.
- Any document that still uses the old numbering is a defect and must be fixed on sight.
- `[ASSUMED Q-11]` – `[ASSUMED Q-13]` stay open until the BA confirms or replaces them.
- Non-blocking findings F-05–F-09 remain open and are not allowed to silently shape code.
