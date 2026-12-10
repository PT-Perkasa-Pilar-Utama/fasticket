# FE-S1-20 creator reply authorization dependency

AC-20.02 requires a User to reply to comments. Current BE PR #34 and 07-ticket-activity.md 7.3 require ticket.update for POST comments, while default User receives ticket.read/create. The frontend owner explicitly approved following actual permissions and recording this dependency on 10 December 2026.

FE renders comments for ticket.read scope and submission only when ticket.update exists. Integration proof grants ticket.update to the isolated test User role to exercise replies; it does not claim default User replies work today. No production permission or backend implementation is changed.

Required BE/TL follow-up: define and implement a safe authorization rule for creator replies (including row scope and any dedicated permission). Avoid granting broad ticket lifecycle mutation rights merely to permit a comment. Update the canonical API contract, shared permission constants if needed, seed/default role policy and direct unauthorized API tests together. Then FE can consume the agreed permission. This proposal does not pre-approve a new permission name or override backend policy.
