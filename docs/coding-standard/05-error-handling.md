# 05 — Error Handling

## 5. Errors

### 5.1 Use typed domain errors

A service throws a domain error with a stable code and an HTTP status, not a string or a generic `Error`.

~~~ts
export class DomainError extends Error {
  constructor(
    readonly code: string,
    readonly status: number,
    message: string,
    readonly fields?: Array<{ field: string; message: string }>,
  ) {
    super(message);
  }
}

throw new DomainError("INVALID_TRANSITION", 422, "Status tiket tidak dapat diubah.");
~~~

### 5.2 Map errors once, at the boundary

One Elysia error handler maps domain errors to the response envelope. Routes do not build error JSON themselves.

~~~ts
app.onError(({ error, set }) => {
  if (error instanceof DomainError) {
    set.status = error.status;
    return { error: { code: error.code, message: error.message, fields: error.fields } };
  }
  set.status = 500;
  return { error: { code: "INTERNAL_ERROR", message: "Terjadi kesalahan pada server." } };
});
~~~

### 5.3 Never swallow an error

No empty `catch`, no `catch { return [] }`, no `?? 0` that hides a failed read. Log with context or rethrow. Rationale: a hidden failure becomes wrong data.

~~~ts
// Correct
try {
  await mailer.sendReset(email, link);
} catch (error) {
  logger.error({ event: "reset_email_failed", error });
}

// Incorrect
try {
  await mailer.sendReset(email, link);
} catch {}
~~~

### 5.4 Validation errors carry fields

A validation failure returns `fields: [{ field, message }]` with the BA message verbatim. The UI maps it to the form.

### 5.5 Do not leak internals

Stack traces, SQL, and driver messages never reach the client. Log them server-side with `requestId`.

### 5.6 Codes in English, messages in Indonesian

`code` is stable English. User-facing `message` follows the BA copy. A message is never a stack trace.

### 5.7 Do not leave floating promises

Await every promise or attach a handled rejection. A fire-and-forget write is a defect unless it is a documented best-effort audit.

### 5.8 Map database errors

Unique violations, foreign-key restrictions, and check violations become domain errors with the documented codes. Do not return raw PostgreSQL errors.