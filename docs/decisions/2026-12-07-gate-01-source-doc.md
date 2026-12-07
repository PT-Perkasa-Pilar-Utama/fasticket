# Gate 0.1 — Source Document Designation

| Field | Content |
| --- | --- |
| **Decision** | BA document `Doc_BA_Ticketing Support System_1 (Versi Adi).xlsx` (Product ID **PRD-009**) is the source of truth for FasTicket. |
| **Date** | 2026-12-07 |
| **Question** | Q-01 |
| **Decider** | Tech Lead (project owner) |

## Reason

The Tech Lead designated this file directly. It is the only existing business document and it contains 25 user-story rows and 152 acceptance-criteria rows, including roles, screens, validation rules, status transitions, and copy. Recommendations from this point on must cite constraints from this document.

**Local-only copy:** `docs/business/Doc_BA_Ticketing_Support_System.xlsx` (gitignored; not committed).

## Constraints extracted

| Constraint | Value from source doc |
| --- | --- |
| Product | Ticketing Support System (internal helpdesk), Product ID PRD-009 |
| Client | PT. Perkasa Pilar Utama (Internal) |
| BA | Fahrudin; submitted to Andreas Octavianus (approval status: Pending) |
| Roles | Admin, User, Agent, Head of Division; self-registration defaults to User |
| Team | FE: Darrel, Azis; BE: Mahes |
| Stack directive (header note) | FE = SolidJS, BE = Elysia JS — to be confirmed in Gates 0.2 and 0.3 |
| Ticket lifecycle | Open → Acknowledged → In Progress → Pending → Fixed → Done |
| Ticket code | `TKT-YYYYMMDD-NNNN` |
| Attachments | JPG/JPEG/PNG, total max 10 MB |
| Session | Must survive closing the browser tab (AC-07.02) |
| Scale / timeline / NFRs | **Not stated** — recorded as open findings, not guessed |

## Rejected alternatives

| Alternative | Why rejected |
| --- | --- |
| Conversational description only | Superseded: the Tech Lead supplied a formal BA document. |
| Agent-drafted scope | Unnecessary and would invent requirements the BA has not approved. |
| Technical spec as source | Does not exist yet; the BA document is the correct input for Phase 1. |

## Challenge (presented before closing)

The document is **not approval-ready**: the Product Overview and Business Value sheets are empty, US/AC numbering has defects, and several ACs are missing. Relying on it verbatim would import those defects into the specs. The Tech Lead accepted it as the source while the defects are tracked in `docs/business/BA_FINDINGS.md` and resolved with the BA before the Spec phase.
