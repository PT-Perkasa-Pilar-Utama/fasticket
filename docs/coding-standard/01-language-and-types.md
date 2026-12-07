# 01 — Language and Types

## 1. Language Baseline

TypeScript 7 in strict mode. Bun is the runtime. ESM only.

### 1.1 Keep the compiler strict

Do not weaken `strict`, `noUncheckedIndexedAccess`, or `verbatimModuleSyntax` to silence a local error. Rationale: a weakened compiler hides defects across the whole project.

~~~ts
// Correct: handle the missing value
const first = rows[0];
if (!first) throw new NotFoundError("ticket");

// Incorrect: disable the check
// @ts-expect-error
const first = rows[0];
~~~

### 1.2 No explicit `any`

Use `unknown` at boundaries and narrow with TypeBox or a guard. Rationale: `any` disables every downstream check. **(enforced)**

~~~ts
// Correct
function parse(input: unknown): TicketInput {
  return Value.Parse(TicketInputSchema, input);
}

// Incorrect
function parse(input: any) {
  return input;
}
~~~

### 1.3 No non-null assertions

Handle `null` and `undefined` explicitly. Rationale: `!` is a runtime crash waiting for the one case the author did not see. **(enforced)**

~~~ts
// Correct
const user = await findUser(id);
if (!user) return notFound();

// Incorrect
const user = await findUser(id);
user!.name;
~~~

### 1.4 No unchecked type assertions

Use narrowing, schema parsing, or a typed adapter. `as const` is allowed. A cast at a third-party boundary is allowed only inside the adapter file with a comment explaining the invariant. Rationale: a cast stops the compiler from protecting the value.

~~~ts
// Correct
const status = isTicketStatus(value) ? value : "Open";

// Incorrect
const status = value as TicketStatus;
~~~

### 1.5 Explicit return types on exported functions

Export the contract, not an inferred shape. Rationale: the public surface stays readable and stable.

~~~ts
export function ticketScope(actor: Actor): SQL {
  // ...
}
~~~

### 1.6 Derive types from schemas

Define the TypeBox schema once; derive the TypeScript type with `Static`. Rationale: two declarations drift.

~~~ts
export const CreateTicket = Type.Object({
  title: Type.String({ minLength: 3, maxLength: 200 }),
  description: Type.String({ minLength: 1, maxLength: 10_000 }),
});
export type CreateTicket = Static<typeof CreateTicket>;
~~~

### 1.7 Model states as discriminated unions

A status with rules is one union or one string literal type, not a set of booleans. Rationale: illegal combinations become unrepresentable.

~~~ts
type TicketState =
  | { status: "Open" }
  | { status: "Fixed"; fixedAt: Date };
~~~

### 1.8 Prefer string literal unions to TypeScript enums

Use `as const` arrays and derived unions. Rationale: literal unions serialize cleanly and match the API.

~~~ts
export const TICKET_STATUSES = ["Open", "Acknowledged", "In Progress", "Pending", "Fixed", "Done"] as const;
export type TicketStatus = (typeof TICKET_STATUSES)[number];
~~~

### 1.9 Use `null` for absent values at boundaries

Database and API use `null`; optional object properties use `undefined`. Do not replace a missing value with `?? 0` or an empty string. Rationale: a fallback hides a data defect.

~~~ts
// Correct
if (ticket.assigneeId === null) return renderUnassigned();

// Incorrect
const assignee = ticket.assigneeId ?? "";
~~~