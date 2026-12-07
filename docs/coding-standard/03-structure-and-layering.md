# 03 — Structure and Layering

## 3. Module Layout

### 3.1 One folder per module

Each backend module has `index.ts` (registration), `routes.ts` (HTTP), `service.ts` (rules), `repository.ts` (SQL), `events.ts` (event types), and tests.

~~~text
apps/api/src/modules/tickets/
├─ index.ts
├─ routes.ts
├─ service.ts
├─ repository.ts
├─ events.ts
└─ service.test.ts
~~~

### 3.2 Dependencies point inward

Route to service to repository. A repository never calls a service, and a route never calls Drizzle. Rationale: the rule layer stays testable without HTTP or SQL.

~~~ts
// Correct
routes -> ticketsService.transition()
ticketsService -> ticketsRepository.updateStatus()

// Incorrect
routes -> db.update(tickets)
~~~

### 3.3 Handlers stay thin

A handler parses input, resolves the actor, calls one service function, maps the result, and sets the status. No business rule, no SQL, no transaction in the handler. Rationale: the handler is transport, not domain.

### 3.4 One owner per table

Only the owning module's repository touches its tables. Cross-module reads go through the owner's public service function. Rationale: boundaries survive refactors.

### 3.5 No cross-module internals

A module may import another module's exported service, never its repository or internal helpers.

~~~ts
// Correct
import { assignTicket } from "../tickets/service";

// Incorrect
import { ticketsRepository } from "../tickets/repository";
~~~

### 3.6 Shared package stays framework-free

`packages/shared` holds constants, TypeBox schemas, and types. It imports no Elysia, Drizzle, Solid, or Bun API. Rationale: both apps can consume it.

## 3.7 Frontend Layout

### 3.7.1 Routes, components, and lib

`routes/` holds screens, `components/` holds reusable UI, `lib/` holds the Eden client, query keys, form bindings, and formatters. No data fetching in a visual component.

~~~tsx
// Correct
const tickets = createQuery(() => ticketKeys.list(filters), () => api.tickets.get({ query: filters }));

// Incorrect
fetch("/api/v1/tickets");
~~~

### 3.7.2 One API client

Components use the Eden client from `apps/web/src/lib/api.ts` or a TanStack Query wrapper. Direct `fetch` is forbidden.

### 3.7.3 Server state in TanStack Query

Remote data lives in TanStack Query. Local UI state lives in Solid signals. Do not copy server data into a signal and keep both in sync.

## 3.8 Rule Placement

### 3.8.1 One business rule, one place

A rule such as a status transition or a delete guard lives in one service function. If a change edits several copies, fix the coupling. Rationale: duplicated rules drift.

### 3.8.2 Validate at the boundary

Validate input at the route or form boundary with TypeBox; trust the parsed value inside the service.

### 3.8.3 Wrappers must earn their place

A wrapper translates data, enforces a policy, or isolates an external system. Delete a pass-through wrapper.