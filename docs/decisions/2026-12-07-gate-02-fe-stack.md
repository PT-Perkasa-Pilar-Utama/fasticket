# Gate 0.2 — Frontend Stack

| Field | Content |
| --- | --- |
| **Decision** | Frontend uses **SolidJS + Vite + TypeScript**. |
| **Date** | 2026-12-07 |
| **Question** | Q-02 |
| **Decider** | Tech Lead (project owner) |

## Reason

The source document header states `FE = SolidJS`, and the User Story sheet assigns two frontend engineers (Darrel, Azis) to the FE column. The Tech Lead confirmed the document's directive, so this gate closes as a confirmation rather than a new choice.

## Rejected alternatives

| Alternative | Why rejected |
| --- | --- |
| React + Vite | Largest ecosystem and hiring pool, but contradicts the stack already recorded in the BA document and the team allocation. |
| Next.js | SSR/SEO are not required for an internal helpdesk; adds routing and rendering complexity. |
| Vue 3 + Vite | No constraint in the source document points to Vue. |

## Challenge (presented before closing)

SolidJS has a smaller ecosystem, fewer ready-made libraries, and a smaller hiring pool than React. If the FE team's SolidJS experience is only aspirational, delivery risk rises. The Tech Lead weighed this and confirmed SolidJS because the BA document and team allocation already assume it.

## Consequences

- FE cards must be written for SolidJS primitives and Vite tooling.
- Any React-only library must be replaced or wrapped; this is a FE-track concern.
- Typed API client remains mandatory; no direct `fetch` in components.
