# 08 — Tests

## 8. Structure

### 8.1 Use the approved runner per layer

| Layer | Runner | Location |
| --- | --- | --- |
| Shared and API | `bun:test` | `packages/shared/src`, `apps/api/tests`, `apps/api/src/modules/*/service.test.ts` |
| Web units | Vitest | `apps/web/src/**/*.test.ts` |
| End to end | Playwright | `apps/web/e2e/` |

### 8.2 Name one behaviour per test

The name states the behaviour and the AC when the test proves one. A failing test must identify the broken rule without reading the body.

~~~ts
it("rejects Fixed -> Open with INVALID_TRANSITION (AC-22.02)", () => {});
~~~

### 8.3 Arrange, Act, Assert

Setup, one action, one assertion group. No hidden work between asserts.

### 8.4 Mock only at the edge

Mock SMTP, the clock, the file store, and third-party HTTP. Never mock the unit under test or the project's own modules. Use the real database for repository tests when practical.

## 8.5 What Must Be Tested

### 8.5.1 Every error condition the service owns

Each domain error code has at least one test that triggers it.

### 8.5.2 Every state transition and the illegal moves

Test each legal transition with its guard and one illegal move on each side. The state machine is the highest-risk rule in the system.

### 8.5.3 Ticket code generation under concurrency

Run parallel creates and prove the codes are unique and sequential. A count-and-add implementation must fail this test.

### 8.5.4 Every AC the card covers

The PR body lists the AC IDs, and a changed test names each one.

### 8.5.5 E2E for wiring cards

A wiring card ships an end-to-end flow with a realistic scenario and a failure or permission path. The simplest success case alone is not evidence.

## 8.6 Junk Patterns

A test matching one of these is rejected in review:

1. No assertion.
2. Compares a value with itself or a copy of itself.
3. Asserts a copied fixture or inventory against its source.
4. Greps source text, an import, or a string, except a user-facing key, byte, or path.
5. Tests a private predicate already covered by a boundary test.
6. Repeats another test of the same contract.
7. Replays a shared helper's tests locally.
8. Exists only to keep a test-only export alive.
9. Covers production code that only tests call.
10. Derives the expected value from the code under test.
11. A mock implements the behaviour being asserted.
12. The fixture supplies what the code must produce.
13. Restates a capability flag instead of exercising it.
14. A negative test passes for an unrelated reason.
15. The name or fixture promises more than the test exercises.

## 8.7 No Test-Only Production Seams

Do not add an export, flag, wrapper, or injection hook that only a test calls. Test at the real boundary. Use the approved adapters (Mailer, Clock, IdGenerator, AttachmentStore) for test control.

## 8.8 Coverage

No percentage gate. Every error condition, state transition, and AC the card covers has a test. Critical money, auth, and permission paths are never untested.

## 8.9 Local E2E Runs Stay Light

Cap workers, use one headless browser, reuse the dev server, run only affected specs, tag heavy scenarios for CI, and keep traces and video on failure only. The suite stops every process it started.