# 02 — Naming

## 2. Identifiers

### 2.1 Files and folders

Use kebab-case for files and lowercase plural for feature folders. Rationale: imports stay predictable on case-sensitive filesystems.

~~~text
apps/api/src/modules/tickets/ticket-code.ts
apps/web/src/routes/ticket-detail.tsx
~~~

Incorrect: `TicketCode.ts`, `Modules/Tickets/`.

### 2.2 Types and components

PascalCase for types, interfaces, and Solid components.

~~~ts
type TicketStatus = "Open" | "Done";
export function TicketCard() {}
~~~

### 2.3 Functions and variables

camelCase. Booleans start with `is`, `has`, `can`, or `should`.

~~~ts
const canAssign = permissions.has("ticket.assign_member");
function resumeTicket(id: string) {}
~~~

### 2.4 Constants

UPPER_SNAKE_CASE for module-level constants.

~~~ts
const MAX_ATTACHMENT_BYTES = 10 * 1024 * 1024;
~~~

### 2.5 Database names

Tables and columns are plural snake_case and singular column names. Foreign keys end with `_id`. Timestamps end with `_at`. Soft delete is `deleted_at`.

~~~sql
ticket_attachments(ticket_id, uploaded_by_id, created_at, deleted_at)
~~~

### 2.6 API paths

Plural kebab-case under `/api/v1`. Actions are verbs on a resource.

~~~http
GET /api/v1/tickets
POST /api/v1/tickets/:id/acknowledge
~~~

### 2.7 Permission keys

`module.action`, lowercase snake for the action.

~~~text
ticket.assign_member
role.assign_permission
~~~

### 2.8 Domain events

`noun.verb` in past tense.

~~~ts
"ticket.created";
"ticket.status_changed";
"role.permissions_changed";
~~~

### 2.9 Avoid abbreviations

Spell the word unless it is a standard term: `id`, `url`, `api`, `http`, `uuid`. Do not create `tkt`, `usr`, `div`.

### 2.10 Test names

Name the behaviour, not the method. Include the AC ID when the test proves one.

~~~ts
it("moves an Open ticket to Acknowledged when the head opens it (AC-11.04)", () => {});
~~~