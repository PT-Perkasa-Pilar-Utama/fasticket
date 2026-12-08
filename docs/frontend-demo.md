# Frontend review and demo

Run `bun install --frozen-lockfile`, then `bun run --cwd apps/web dev --mode demo --host 127.0.0.1`.
Open http://localhost:5173. The header identifies the local demo. It uses development-only HTTP fixtures, not the API or database. Production builds cannot enable this adapter. Do not enter real personal data or passwords into the demo.

Normal `bun run dev:web` uses the API, session cookie, and session guard. The current dev baseline exports health routes only. Feature clients use the documented spec contract until the matching BE cards expose their typed routes. Backend integration, server permission enforcement, transactional code generation, and notifications require those BE cards and are not proven by the demo.

Foundation: FE-S1-00. Feature branches each add one feature directory and depend on this foundation. Merge the foundation first. The local combined demo branch composes all feature commits for review; do not merge it as a feature PR.

BA behavior and validation copy take precedence over conflicting Figma labels. Visual reference: supplied PNG/SVG exports, Source Sans 3, JetBrains Mono for record identifiers, header #1D4ED8 at 72px, sidebar 240px, content padding 24px, control radius 6px, sidebar and card radius 8px. SVG text uses 14px; form inputs use 16px per repository accessibility requirements. No binary BA or design archive is committed.
