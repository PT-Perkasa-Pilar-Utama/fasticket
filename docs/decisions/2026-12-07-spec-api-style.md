# Spec Decision — API Style

| Field | Content |
| --- | --- |
| **Decision** | REST routes with **Eden Treaty** as the typed client. |
| **Date** | 2026-12-07 |
| **Question** | Q-15 |
| **Decider** | Tech Lead (project owner) |

## Reason

Elysia exposes route types natively, so Eden gives the SolidJS client end-to-end type safety without a code-generation step. REST keeps HTTP semantics (status codes, caching, idempotency) that the acceptance criteria rely on, and the team is TypeScript-only.

## Rejected alternatives

| Alternative | Why rejected |
| --- | --- |
| REST + OpenAPI/orval | More portable to non-TS clients, but adds a generation step and a second contract to keep in sync at this stage. |
| GraphQL | Flexible querying, but resolver and N+1 overhead for a CRUD-heavy helpdesk. |
| tRPC | Strong TypeScript DX, but less HTTP-native and not portable. |

## Challenge (presented before closing)

Eden couples the frontend to the Elysia app type. If a mobile or partner client appears, an OpenAPI document must be produced anyway. The Tech Lead accepted the coupling for MVP speed, with the rule that route schemas stay explicit so an OpenAPI export can be added without rewriting handlers.

## Consequences

- All API routes live under `/api`; health endpoints remain outside it.
- The frontend imports the API type only; it never imports server runtime code.
- Components use the Eden client or TanStack Query wrappers; direct `fetch` stays forbidden.
- Error responses use one envelope shape, defined in the API spec.
