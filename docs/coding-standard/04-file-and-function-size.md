# 04 — File and Function Size

## 4. File Size

### 4.1 Cap files at 300 lines, split at 250

A file approaching 250 lines is split before it reaches 300. Rationale: small files are reviewable and testable.

~~~text
tickets/routes.ts          120 lines
tickets/routes/transitions.ts  80 lines
~~~

### 4.2 Split by feature, not by utility

Extract a cohesive responsibility into a sibling file or a subfolder named for the feature. Do not move helpers into a shared `utils` bucket.

~~~text
tickets/
├─ routes.ts
├─ routes/
│  ├─ list.ts
│  └─ transitions.ts
~~~

### 4.3 One file, one job

A file that serves two features is split even below the line cap. Rationale: unrelated changes should not collide.

## 5. Functions

### 5.1 Keep cognitive complexity at 10 or below

Biome rejects functions above 10. Split by extracting named functions, not by suppressing the rule. Rationale: a function with more than ten paths cannot be covered by a few tests. **(enforced)**

~~~ts
// Correct
async function seed(): Promise<void> {
  const permissions = await seedPermissions();
  const roles = await seedRoles(permissions);
  await seedOrganization();
  await seedAdmin(roles);
}

// Incorrect
async function seed(): Promise<void> {
  // 30 sequential branches and loops
}
~~~

### 5.2 Keep functions under 50 lines

A function that no longer fits on one screen is doing more than one job. Extract the steps and name them.

### 5.3 Return early

Handle the error and exit; keep the happy path unindented.

~~~ts
if (!ticket) return notFound();
if (ticket.status !== "Fixed") return invalidTransition();
return confirm(ticket);
~~~