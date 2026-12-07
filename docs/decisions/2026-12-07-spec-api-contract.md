# Spec Decision — API Contract Shape

| Field | Content |
| --- | --- |
| **Decision** | REST contract under `/api/v1` with `{data, meta?}` success envelopes, one error envelope, cookie authentication, and action endpoints for ticket transitions. |
| **Date** | 2026-12-07 |
| **Question** | Q-29 |
| **Decider** | Tech Lead (project owner) |

## Reason

The technical specs already choose REST and Eden. A versioned base path protects future clients, one envelope keeps client code uniform, and action endpoints keep the ticket state machine on the server instead of exposing a writable `status` field. Cookie auth matches the custom session decision in Gate 0.6.

## Rejected alternatives

| Alternative | Why rejected |
| --- | --- |
| Versionless `/api` | No room for a breaking change; Nginx already proxies `/api/`. |
| `PATCH /tickets/:id` with a writable status | Leaks the state machine to every client and invites illegal transitions. |
| Bearer tokens | Immediate revocation and tab-close persistence are harder than the session table. |
| Separate OpenAPI-first contract | Useful later for non-TS clients, but Eden already gives the TS client today. |

## Challenge (presented before closing)

Action endpoints multiply routes and force the client to know which action is legal. The Tech Lead accepted this because the ticket detail response exposes the legal actions, and the server remains the only authority on transitions. An OpenAPI export can be added later without changing the handlers.

## Consequences

- Base path `/api/v1`; health stays at `/healthz` and `/readyz`.
- Success `{data, meta?}`; error `{error:{code,message,fields?,requestId}}`.
- Ticket transitions use `/acknowledge`, `/assign`, `/priority`, `/pending`, `/resume`, `/fixed`, `/confirm`.
- Ticket list page size is fixed at 6; other lists default 20.
- No idempotency keys or ETags in MVP; unique constraints and state guards handle duplicates and races.