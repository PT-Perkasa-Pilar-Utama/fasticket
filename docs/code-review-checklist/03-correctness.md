# 03 — Correctness

- [ ] Every AC in the PR body is exercised by a changed test or an e2e flow. See [8.5.4](../coding-standard/08-tests.md#854-every-ac-the-card-covers).
- [ ] A status change goes through the one transition function and checks the actor and guard. See [6.3](../coding-standard/06-concurrency-and-transactions.md#63-state-transitions-are-atomic).
- [ ] Every multi-step write runs in one transaction with its audit and notification rows. See [6.1](../coding-standard/06-concurrency-and-transactions.md#61-one-transaction-per-command).
- [ ] The ticket code is issued by the transactional counter, not `COUNT(*) + 1`. See [6.2](../coding-standard/06-concurrency-and-transactions.md#62-ticket-codes-are-issued-transactionally).
- [ ] Input is validated at the boundary; unknown fields are rejected; the service trusts the parsed value. See [9.3.1](../coding-standard/09-security-and-secrets.md#931-validate-every-boundary).
- [ ] Domain errors carry a stable code and status; no string throws or raw database errors. See [5.1](../coding-standard/05-error-handling.md#51-use-typed-domain-errors).
- [ ] No error is swallowed into an empty catch or a fallback value. See [5.3](../coding-standard/05-error-handling.md#53-never-swallow-an-error).
- [ ] Null and undefined cases are handled explicitly; no `?? 0` or `?? ""` hides missing data. See [1.9](../coding-standard/01-language-and-types.md#19-use-null-for-absent-values-at-boundaries).
- [ ] Row scope is applied to list, detail, dashboard, search, comments, and download. See [9.4.2](../coding-standard/09-security-and-secrets.md#942-apply-row-scope-everywhere).
- [ ] Soft-deleted rows are excluded from active queries; archived rows cannot authenticate. See [3.4](../coding-standard/03-structure-and-layering.md#34-one-owner-per-table).
- [ ] Dates and timestamps use ISO 8601 at the boundary and `Asia/Jakarta` for the ticket-code day. See [1.9](../coding-standard/01-language-and-types.md#19-use-null-for-absent-values-at-boundaries).
- [ ] Pagination is bounded; list endpoints never scan without a limit. See [6.8.1](../coding-standard/06-concurrency-and-transactions.md#681-select-only-the-columns-you-read).
- [ ] No N+1 query is introduced. See [6.8.2](../coding-standard/06-concurrency-and-transactions.md#682-avoid-n1).
- [ ] No magic number or string; named constants are used. See [2.4](../coding-standard/02-naming.md#24-constants).
- [ ] Regular expressions are module-level and do not use the global flag with `test` or `exec`. See [6.8.3](../coding-standard/06-concurrency-and-transactions.md#683-regular-expressions-at-module-level).
- [ ] A rule that changes for different features is not shared with code that only looks alike. See [3.8.1](../coding-standard/03-structure-and-layering.md#381-one-business-rule-one-place).