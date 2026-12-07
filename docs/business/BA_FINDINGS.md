# BA Review Findings — Ticketing Support System (PRD-009)

Source: `docs/business/Doc_BA_Ticketing_Support_System.xlsx` (local-only, gitignored).
Reviewed: 2026-12-07
Status: blocking findings resolved by Gate 0.10b; non-blocking findings remain open

## Resolution summary

| Finding | Status | Resolution |
| --- | --- | --- |
| F-01 Empty business context | **Resolved with assumptions** | Filled with `[ASSUMED Q-11]` (scale), `[ASSUMED Q-12]` (timeline), `[ASSUMED Q-13]` (metrics) |
| F-02 Duplicate US-19 / missing US-24 | **Resolved** | Renumbered: Workflow 19, Comment 20, Pending 21, Fixed 22, Confirm 23, Reset 24 |
| F-03 Duplicate AC-19.01/19.02 | **Resolved** | Comment ACs renumbered to AC-20.01/20.02; later groups shifted to match their story |
| F-04 Missing AC-11.05–11.09 | **Resolved** | Treated as intentionally deleted; gap retained, no invented criteria |
| F-05 Broken TBD reference | Open | Needs BA answer for the page shown after "Yes" on ticket close |
| F-06 BA approval pending | Open | Approval by Andreas Octavianus still pending |
| F-07 Ambiguous dates | Open | DD/MM vs MM/DD must be confirmed; UI can display an unambiguous format |
| F-08 No NFRs | Partially covered | Assumptions Q-11/Q-12/Q-13; real NFRs still needed |
| F-09 No security requirements | Open | Password policy, lockout, rate limits, email verification still undecided |

## Why the sheet shows 23 unique US

The User Story sheet has 24 story rows but only 23 unique IDs: US-19 appears twice, for Workflow Management and Memberi Komentar. The AC sheet also uses US-24 for Reset Password while the story sheet labels that row US-23. The corrected numbering from Gate 0.10b resolves this to 24 unique stories. No story was added or removed; Reset Password is the 24th story, already present in the sheet.

## Corrected trace

| Story | New ID | Acceptance criteria |
| --- | --- | --- |
| Workflow Management | US-19 | AC-19.01 – AC-19.12 |
| Memberi Komentar pada Tiket | US-20 | AC-20.01 – AC-20.02 |
| Pending dan Lanjutkan Pengerjaan | US-21 | AC-21.01 – AC-21.04 |
| Menandai Tiket Fixed | US-22 | AC-22.01 – AC-22.02 |
| Konfirmasi Penyelesaian Tiket | US-23 | AC-23.01 – AC-23.04 |
| Lupa dan Reset Password | US-24 | AC-24.01 – AC-24.11 |

## Facts to carry into the specs

- Roles: Admin, User, Agent, Head of Division.
- Ticket statuses: Open, Acknowledged, In Progress, Pending, Fixed, Done.
- Ticket code: `TKT-YYYYMMDD-NNNN`.
- Attachment: JPG/JPEG/PNG, total max 10 MB.
- Session must persist after the browser tab closes (AC-07.02).
- Head of Division assigns Agents only from their own division (AC-13.01).
- Audit trail records activity type, user, date, and time (US-18).
- Workflow engine: trigger From/To/status, conditions priority/created-before, actions assign/notify, with simulation (US-19 Workflow).
