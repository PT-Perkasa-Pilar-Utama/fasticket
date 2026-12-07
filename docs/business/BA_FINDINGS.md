# BA Review Findings — Ticketing Support System (PRD-009)

Source: `docs/business/Doc_BA_Ticketing_Support_System.xlsx`
Reviewed: 2026-12-07
Status: open — to resolve with BA (Fahrudin) before Spec phase

## Blocking defects

| ID | Sheet / row | Finding | Impact | Needed from BA |
| --- | --- | --- | --- | --- |
| F-01 | Product Overview, Business Value | All business-context fields are empty (feature name, business goal, personas, problem, solution, impact, metrics). | No stated business value, success metrics, scale, or timeline to ground architecture and NFRs. | Fill the sheets or confirm the scope in a follow-up. |
| F-02 | User Story | `US-19` is used twice: "Workflow Management" and "Memberi Komentar". There is no `US-24` row, but the AC sheet references `US-24` (reset password). | Traceability is broken from comments onward; every AC from AC-19.01 is ambiguous. | Confirm intended IDs: Workflow=US-19, Comment=US-20, Pending=US-21, Fixed=US-22, Confirm=US-23, Reset Password=US-24. |
| F-03 | Acceptance Criteria | `AC-19.01` and `AC-19.02` are duplicated (rows for US-19 Workflow and rows for US-20 Comment). | Two different ACs share an ID; cards cannot cite them uniquely. | Renumber comment ACs to `AC-20.x` and shift the rest consistently. |
| F-04 | Acceptance Criteria | `AC-11.05` through `AC-11.09` are missing. | Unknown whether ACs were deleted intentionally or never written. | Confirm deletion or supply the ACs. |

## Non-blocking defects

| ID | Location | Finding |
| --- | --- | --- |
| F-05 | AC-22.02 | `TBD: halaman setelah "Yes" belum dijelaskan di NOTE, lihat sheet Pertanyaan Terbuka no. 1` — no numbered open-questions sheet exists. |
| F-06 | BA Approval | Approval status is **Pending** (submitted to Andreas Octavianus). |
| F-07 | Projects | Dates such as `04/02/2026` are ambiguous (DD/MM vs MM/DD); AC-04.11 compares end date against start date. |
| F-08 | Whole document | No NFRs: expected users, ticket volume, concurrent usage, uptime, backup, retention, audit retention. |
| F-09 | Whole document | No explicit security requirements beyond login and role permissions (password policy, lockout, rate limiting, email verification). |

## Facts to carry into the specs

- Roles: Admin, User, Agent, Head of Division.
- Ticket statuses: Open, Acknowledged, In Progress, Pending, Fixed, Done.
- Ticket code: `TKT-YYYYMMDD-NNNN`.
- Attachment: JPG/JPEG/PNG, total max 10 MB.
- Session must persist after the browser tab closes (AC-07.02).
- Head of Division assigns Agents only from their own division (AC-13.01).
- Audit trail records activity type, user, date, and time (US-18).
- Workflow engine: trigger From/To/status, conditions priority/created-before, actions assign/notify, with simulation (US-19 Workflow).
