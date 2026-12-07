# 05 — API Contract

- [ ] The operation signature matches `docs/api-specs/` exactly: method, path, and status. See [1.1](../coding-standard/01-language-and-types.md#1-language-baseline).
- [ ] Success responses use `{ data, meta? }`; errors use `{ error: { code, message, fields?, requestId } }`. See [1.3](../coding-standard/01-language-and-types.md#13-no-non-null-assertions).
- [ ] Error codes and HTTP statuses match the conventions table. See [5.1](../coding-standard/05-error-handling.md#51-use-typed-domain-errors).
- [ ] The access line matches the role and permission in the API spec; row scope is applied. See [9.4.2](../coding-standard/09-security-and-secrets.md#942-apply-row-scope-everywhere).
- [ ] Request fields, types, required flags, and conditional fields match the spec. See [9.3.1](../coding-standard/09-security-and-secrets.md#931-validate-every-boundary).
- [ ] Response fields, enums, nullability, and timestamps match the data model. See [1.9](../coding-standard/01-language-and-types.md#19-use-null-for-absent-values-at-boundaries).
- [ ] Collection endpoints return `page`, `pageSize`, `total`, and `totalPages`; the ticket list is fixed at 6. See [6.8.1](../coding-standard/06-concurrency-and-transactions.md#681-select-only-the-columns-you-read).
- [ ] Ticket transitions use the action endpoints, not a writable `status`. See [6.3](../coding-standard/06-concurrency-and-transactions.md#63-state-transitions-are-atomic).
- [ ] `DELETE` is a soft delete and returns `204`; archived rows leave active queries. See [3.4](../coding-standard/03-structure-and-layering.md#34-one-owner-per-table).
- [ ] The operation status in `docs/api-specs/_index.md` is updated to `OK` when the card is done. See [10.4.1](../coding-standard/10-comments-commits-and-docs.md#1041-update-the-api-tracker).