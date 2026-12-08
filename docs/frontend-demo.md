# Frontend review and demo

Run `bun install --frozen-lockfile`, then `bun run --cwd apps/web dev --mode demo --host 127.0.0.1`.
Open http://localhost:5173. The header identifies the local demo. It uses development-only HTTP fixtures, not the API or database. Production builds cannot enable this adapter. Do not enter real personal data or passwords into the demo.

The combined local branch is `demo/fe-us-01-02-04-08`. Demo state lives in memory and resets on page refresh. Use the sidebar to open Users, Roles, Projects, and All Tickets. Open All Tickets, then click New Ticket to open the creation modal. The seeded `xyz123` user and Catalog App project demonstrate blocked deletion. No backend or database is required for this demo.

Click Demo lokal or the account menu to choose Admin, User, Agent or Head of Division. The selected account persists through refresh in the same tab; changing accounts without refreshing keeps the in-memory demo records. Account switching returns to Dashboard and refreshes permissions and query state. Only User, Agent and Head of Division can create tickets; Admin can use the management screens and read the ticket list. New demo user/project IDs use USR-xxx and PRJ-xxx sequences. Real API UUIDs are not reformatted by the demo generator.

Normal `bun run dev:web` uses the API, session cookie, and session guard. The current dev baseline exports health routes only. Feature clients use the documented spec contract until the matching BE cards expose their typed routes. Backend integration, server permission enforcement, transactional code generation, and notifications require those BE cards and are not proven by the demo.

Foundation: FE-S1-00. Feature branches each add one feature directory and depend on this foundation. Merge the foundation first. The local combined demo branch composes all feature commits for review; do not merge it as a feature PR.

The standalone foundation has the protected Dashboard and does not implement ticket, user, role or project pages. The legacy `/tickets/new` alias uses `/tickets` when that feature is registered, and otherwise falls back to the protected Dashboard. Route guards and sidebar visibility follow the session's effective permissions for every role. Successful logout clears protected query state and replaces the current entry with `/login`; a cached document restored through browser history hides its private UI until a fresh session check completes. Round 1 regression evidence is in [FE-S1-00 review corrections](evidence/FE-S1-00-review-r1.md).

Delete confirmations and success toasts belong to the owning feature PRs. The standalone foundation contains neither their implementation nor their feature acceptance tests; see the [Round 2 scope correction](evidence/FE-S1-00-review-r2.md).

BA behavior and validation copy take precedence over conflicting Figma labels. Visual reference: supplied PNG/SVG exports, Source Sans 3, JetBrains Mono for record identifiers, header #1D4ED8 at 72px, sidebar 240px, content padding 24px, control radius 6px, sidebar and card radius 8px. SVG text uses 14px; form inputs use 16px per repository accessibility requirements. No binary BA or design archive is committed.

The latest requested UI revision uses Cancel / Delete confirmations, names in user deletion prompts, role cards without sequence labels, and success notifications with a 3-second duration and close icon. Edit User retains its selected division and omits password fields. All Tickets is the entry route for the owning ticket feature. Ticket-list scope, advanced filters and full detail behavior remain in their own FE cards.

## Verification

- `bun run typecheck`, `bun run test`, `bun run build` from the repository root.
- Run `bun run test:e2e` from `apps/web`. Playwright uses one headless Chrome worker, reuses the demo server, and starts/stops a second normal-mode server on port 5174 for session-guard tests. Install Chrome or adjust the configured channel to an installed Playwright Chromium for another environment.
- Screenshot evidence lives under `docs/evidence/`, split by FE card.
- Local Windows Application Control blocks the native Biome executable, including outside the sandbox. Official Biome WASM 2.6.10 was used with the repository configuration to lint and format the source. This does not make the native `bun run check` command pass on this machine.
- Browser demo tests prove frontend behavior only. The normal-mode session redirect test stubs the auth HTTP response. Database persistence, real API contracts, server-side guards, audit, SMTP, destination notifications, and transactional ticket-code generation remain unverified until the matching BE cards are available.
