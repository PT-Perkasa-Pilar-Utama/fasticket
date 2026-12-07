# Gate 0.3 — Backend Stack

| Field | Content |
| --- | --- |
| **Decision** | Backend uses **ElysiaJS on Bun with TypeScript**. |
| **Date** | 2026-12-07 |
| **Question** | Q-03 |
| **Decider** | Tech Lead (project owner) |

## Reason

The source document header states `BE = Elysia JS`, and the User Story sheet assigns the backend column to Mahes. Elysia on Bun keeps the whole codebase in TypeScript, matching the SolidJS frontend and enabling shared types at the API seam. The Tech Lead confirmed the document's directive.

## Rejected alternatives

| Alternative | Why rejected |
| --- | --- |
| Hono + Node.js | Broader ecosystem and multi-runtime support, but diverges from the stack recorded in the BA document and splits the runtime from the confirmed Bun direction. |
| NestJS + Node.js | Opinionated enterprise structure and DI add boilerplate a three-person team does not need for this scope. |
| FastAPI + Python | Strong for data/ML services, but breaks TypeScript end-to-end and no source-doc constraint points to Python. |

## Challenge (presented before closing)

Bun and Elysia are younger than Node. Risks: some Node-only native libraries or operational tooling may not work, and the host must run Bun (Docker `oven/bun`). The Tech Lead weighed this and confirmed ElysiaJS + Bun, consistent with the BA document.

## Consequences

- BE code, tests (`bun:test`), and scripts run on Bun.
- Deployment uses a Bun runtime image; Node-only native dependencies are rejected at review time.
- Shared TypeScript types live in a shared package consumed by FE and BE.
