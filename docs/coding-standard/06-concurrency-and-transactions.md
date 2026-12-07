# 06 — Concurrency and Transactions

## 6. Transactions

### 6.1 One transaction per command

A command that performs more than one write runs inside one transaction. Audit and notification rows that belong to the change share that transaction.

~~~ts
await db.transaction(async (tx) => {
  const ticket = await ticketsRepository.transition(tx, id, from, to);
  await auditRepository.record(tx, { action: "ticket.status_changed", entityId: ticket.id });
  await notificationRepository.insert(tx, { userId: ticket.createdById, type: "ticket_fixed" });
});
~~~

### 6.2 Ticket codes are issued transactionally

Increment the daily counter and insert the ticket in one transaction. Never derive the next number with `COUNT(*) + 1`. The unique constraint is the final guard.

### 6.3 State transitions are atomic

Use a conditional update or a row lock so two actors cannot both move a ticket from the same status. A stale move returns `409 CONFLICT` or `422 INVALID_TRANSITION`.

~~~sql
UPDATE tickets SET status = 'In Progress'
WHERE id = $1 AND status = 'Acknowledged'
RETURNING *;
~~~

### 6.4 No external calls inside a database transaction

SMTP, file writes outside the database, and HTTP calls run after commit. A slow relay must not hold a transaction open.

### 6.5 Workflow evaluation runs after commit

Ticket create or transition commits first, then the workflow engine evaluates. Workflow actions do not recursively trigger evaluation in the same request.

### 6.6 Throttle session activity writes

Update `last_active_at` at most once per minute per session. Do not write on every request.

## 6.7 Uniqueness and Races

### 6.7.1 Unique constraints are the final guard

Check duplicates for a friendly error, but rely on the partial unique index for correctness. Map the violation to `DUPLICATE_USERNAME`, `DUPLICATE_EMAIL`, or a conflict code.

### 6.7.2 Retry the ticket-code conflict once

If the unique insert conflicts, regenerate the number once and retry inside the same command. Do not loop forever.

## 6.8 Query Hygiene

### 6.8.1 Select only the columns you read

Name the columns in the query. Never `SELECT *` in application code.

### 6.8.2 Avoid N+1

Load related rows with a join or a batched lookup. A list endpoint must not issue one query per row.

### 6.8.3 Regular expressions at module level

Define a regex once at module scope. Never call `test` or `exec` on a global or sticky regex; use `matchAll` or `replace`.