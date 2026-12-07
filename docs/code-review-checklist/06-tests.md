# 06 — Tests

- [ ] A BE or FE card changes a test; a wiring card changes an e2e test; a `feat` or `fix` changes a test. See [10.3.2](../coding-standard/10-comments-commits-and-docs.md#1032-a-be-or-fe-card-changes-a-test).
- [ ] Every AC ID in the PR body appears in a changed test title. See [8.5.4](../coding-standard/08-tests.md#854-every-ac-the-card-covers).
- [ ] Each test names one behaviour and fails when that behaviour breaks. See [8.2](../coding-standard/08-tests.md#82-name-one-behaviour-per-test).
- [ ] Every error condition the service owns has a test. See [8.5.1](../coding-standard/08-tests.md#851-every-error-condition-the-service-owns).
- [ ] Every legal transition and its illegal neighbours are tested. See [8.5.2](../coding-standard/08-tests.md#852-every-state-transition-and-the-illegal-moves).
- [ ] Ticket-code concurrency has a parallel-create test. See [8.5.3](../coding-standard/08-tests.md#853-ticket-code-generation-under-concurrency).
- [ ] A wiring card ships an e2e flow with a failure or permission path. See [8.5.5](../coding-standard/08-tests.md#855-e2e-for-wiring-cards).
- [ ] No changed test matches a junk pattern. See [8.6](../coding-standard/08-tests.md#86-junk-patterns).
- [ ] No `skip`, `only`, or todo marker is in the diff. See [10.3.4](../coding-standard/10-comments-commits-and-docs.md#1034-a-pr-is-done-when-it-opens).
- [ ] No test-only production seam was added. See [8.7](../coding-standard/08-tests.md#87-no-test-only-production-seams).
- [ ] Mocks sit at the edge only; the unit under test is not mocked. See [8.4](../coding-standard/08-tests.md#84-mock-only-at-the-edge).
- [ ] Local e2e runs are light and stop every process they start. See [8.9](../coding-standard/08-tests.md#89-local-e2e-runs-stay-light).