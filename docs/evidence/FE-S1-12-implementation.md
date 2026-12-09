# FE-S1-12: Ticket priority control

Date: 2026-12-09. Branch: `feat/FE-S1-12-ticket-priority`. Base: latest integrated `origin/dev` at `abdebfd` (merged normally for Round 1). Reviewer: aryanibos. Assignee: Derrr805. Status: open for review, not marked done or merged.

## Scope and behaviour

AC-12.01, AC-12.02.

The control renders the priority returned by the server, including Medium for a new ticket, rather than inventing a client default. Only Admin or the destination Head of Division with ticket.set_priority sees an editable dropdown. Done tickets cannot be edited. The action saves through Eden and refreshes ticket/dashboard caches. Agent and User views remain read-only.

Endpoints under /api/v1: GET /tickets/:id, POST /tickets/:id/priority.

## Evidence

The destination lead selects High and saves it through the real priority endpoint. PostgreSQL priority and ticket.priority_changed audit are checked. A creator User sees a read-only value; a direct unauthorized POST returns 403 without changing the persisted High priority.

- [Live screenshot](FE-S1-12-live.png)
- [Card-specific live result](FE-S1-12-live-result.json)
- Boundary browser tests: `apps/web/e2e/fe-12.spec.ts` (7 scenarios, including embedded detail).
- Live browser test and guarded fixture repository: `apps/web/e2e/live/fe-12.live.ts`, `fe-12.repository.ts`.

Live verification uses production routes, services, repositories, HttpOnly cookie sessions and PostgreSQL 17; there is no page.route HTTP stub in the live flow. Database fixtures are restricted to the exact isolated test database and resource cleanup remains invocation-owned under the existing Docker lock. No demo runtime is included in this branch.

The tested backend is `origin/feat/BE-S1-15-dashboard-reporting` at `eb0ab91`, which contains BE-S1-08 through BE-S1-15, locally merged with dev. Four FE changes are overlaid in a disposable integration checkout. The feature branch itself contains FE changes only and builds against dev. These BE endpoints still need to be merged into dev before this feature works there; the API tracker is not falsely marked OK by this FE card.

## Visual baseline

Supplied PNG/SVG exports for US 12, plus the Detail Tickets or Dashboard reference as applicable. Existing Source Sans 3 and JetBrains Mono fonts are reused. Detail/panel borders use #dbe2ef and 8px radius; dropdown inset follows the shared control CSS. Desktop evidence is 1440 by 939 CSS pixels; responsive boundary tests use 390 by 844 where applicable. Server values replace the static design examples.

## Verification and reproduction

1. On the standalone branch: `bun install --frozen-lockfile`, `bun run typecheck`, `bun run test`, `bun run build`.
2. From apps/web: `bun run test:e2e -- e2e/fe-12.spec.ts` with one headless Chrome worker.
3. For live proof, use a disposable checkout containing the BE baseline above, latest dev and this FE branch, then run `bun run --cwd apps/web test:e2e:live fe-12.live.ts`. The existing runner creates PostgreSQL, migrates/seeds, runs live tests and removes only its own Compose resources. Install Chrome and Docker first. The CLI resolver supports both normal and hoisted Bun installs.
4. The live reporter now records the actual checkout HEAD and working-tree state instead of a historical hardcoded baseline. The shared harness is already in dev via FE-S1-11; this branch now has zero shared-harness diff against dev.

Windows Application Control blocks the native Biome executable in this environment. Official Biome WASM 2.6.10 uses the repository configuration for lint and formatting verification; this is not a claim that the native combined check command ran successfully.

## Boundaries and remaining dependencies

The standalone /tickets/:id/priority route remains available. The detail route and full TicketDetail DTO are now present in dev via FE-S1-11, and this branch uses that merged baseline. The panel is discovered by the existing detail glob. The owner explicitly retained Setup Priority and Priority was Updated on 9 December 2026; see docs/decisions/2026-12-09-us12-priority-copy.md. This is an owner copy decision, not BA sign-off.

Final local gates: workspace typecheck, live-spec TypeScript check, 59 unit/API tests and production build passed. Biome WASM reports zero lint errors and zero formatting differences. US 15 also passed the full 20-scenario existing/browser suite after updating the homepage session-guard assertions.


## Round 1 review corrections

- F1: editable and standalone headings now say Ticket Priority.
- F2: unsaved priority is an explicit draft, never a mirrored server signal. Ticket ID is memoized before resetting the draft so parent object updates with the same ID do not clear it; save success resets it. Browser tests simulate real query focus/refetch while a draft exists, prove another server value arrives, preserve Urgent, then save it.
- F3/F4: feature access helper uses shared ROLES and ticket.set_priority. DOM values are narrowed through TICKET_PRIORITIES.find without an assertion. Admin/destination HoD/Agent/User/other-division HoD cases are exercised.
- F5: the frontend owner explicitly retained both Figma action and existing success text. The dated decision above replaces the unregistered copy tag; TL review remains authoritative.
- F6: GET/POST use the full existing TicketDetail DTO, detail cache updates merge current metadata with the response, and the standalone route uses its own ticket-priority key. Mutation variables capture the ticket ID before the request. Embedded tests verify title/description remain after save.
- F7: embedded Admin and HoD heading/refetch/save plus read-only User/Agent browser cases were added. The real API/PostgreSQL test now opens /tickets/:id, saves Medium to High, checks persisted value and audit, then proves creator cannot edit/direct POST is 403.
- F8: FE-S1-12-live-result.json is the unmodified result of the scoped run `bun apps/web/e2e/live/run.ts fe-12.live.ts` on the documented existing local integration checkout. Its stats.expected=1 and tests length=1 agree. No per-card manual filtering or editing was used. Current source checksums are recorded separately in FE-S1-12-review-sources.json.
- F9: origin/dev abdebfd was merged normally, without history rewriting. Both shared harness files now have zero diff against dev; the feature introduces no shared harness change.

Latest checks: 7 scoped browser scenarios and 1 real API/PostgreSQL scenario passed. Workspace typecheck, 90 unit/API tests, production build and Biome WASM lint/format pass. The updated screenshot is the embedded Detail Ticket panel. Runtime BE prerequisites remain #16 and #17; no BE implementation or demo source is included.

