# Decision — Revised BA Workbook (Copy 2)

| Field | Content |
| --- | --- |
| **Decision** | The revised local workbook `Doc_BA_Ticketing Support System_1 (Versi Adi) (2).xlsx` is the current source. Content diff against the prior copy is zero: same 24 story rows, same 151 AC rows. |
| **Date** | 2026-12-07 |
| **Question** | Q-33 |
| **Decider** | Tech Lead (project owner) |

## Reason

The Tech Lead supplied a revised copy. A row-by-row comparison of the User Story and Acceptance Criteria sheets shows no content change. The workbook still repeats US-19 for Workflow Management and Memberi Komentar, and still labels Reset Password as US-23 in the story sheet while its ACs use US-24.

## What the count means

- The sheet has 24 story rows.
- Only 23 IDs are unique because US-19 is duplicated.
- The AC sheet references US-24 for Reset Password.
- After the Gate 0.10b correction, the canonical count is 24 unique stories.
- No story was removed and no new story was added. Reset Password is the 24th, already present in the sheet.

## Consequence

- The local workbook is replaced with copy 2; it remains gitignored.
- The FE owner of US-19 Workflow is **Azis**, as shown in the sheet. The board's `FE-S1-19` owner is corrected from Darrel to Azis.
- `BA_FINDINGS.md` now explains the 23 versus 24 count so the defect is not mistaken for a removed story.