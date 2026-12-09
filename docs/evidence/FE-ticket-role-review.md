# FE-S1-11 / FE-S1-02 review corrections

Based directly on the revised screenshots supplied on 9 December 2026.

- Ticket Information omits Priority and Assigned to. The API fields are retained for other controls.
- Opening an Open ticket auto-acknowledges only for a Head of Division in the destination division with ticket.update. Admin, Agent, User and other-division HoD do not send the mutation.
- Add Role, Edit Role and View Permission share the revised matrix: CRUD and the first additional action on one line, set_priority on the following line. Keep real workflow.execute available. Description remains optional under the existing contract; no validation or permission keys were removed.

Verification: 10 browser scenarios passed (8 detail, 2 Roles); workspace typecheck, 90 unit/API tests and production build passed. Official Biome 2.6.10 WASM check: zero errors and zero formatting differences; Windows native executable remains blocked by Application Control.

Real integration: the invocation-owned PostgreSQL 17 run used the existing local verification checkout (04e2e23526117bcf16e1cce9bdc5ff7edd3db0c7) with the exact revised detail state/information and live fixture/spec overlaid. One live test passed without HTTP fixtures: Admin leaves status Open, acknowledged_at null and no status-change audit; destination HoD changes it to Acknowledged with audit. This checkout contains pending BE detail implementation; dev still awaits BE PR #16. This revision does not claim that prerequisite is merged or change backend authorization.

The stored result records the actual checkout and test result. Screenshot references:
- FE-role-review-add.png
- FE-role-review-edit.png
- FE-role-review-view.png
- FE-ticket-review-live.png

Notification icon changes are delivered separately in existing PR #27 as approved by the user.
