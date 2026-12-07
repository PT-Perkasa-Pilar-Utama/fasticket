# Coding Standard — FasTicket

**Version:** 1.0  
**Date:** 2026-12-07  
**Author:** Tech Lead  
**Status:** Active  
**Phase:** Build

FasTicket is an internal ticketing system built as a Bun workspaces monorepo: Elysia on Bun for the API, SolidJS with Vite for the web app, PostgreSQL 17 with Drizzle, and TypeBox as the shared schema layer. Modules are a modular monolith with explicit boundaries.

## Verification Commands

| Gate | Command |
| --- | --- |
| Types | `bun run typecheck` |
| Lint and format | `bun run lint` |
| Format write | `bun run format` |
| Tests | `bun run test` |
| Web build | `bun run build` |
| Full gate | `bun run check` |

CI runs the same commands. Pre-commit hooks are not installed yet; the setup card adds them and reads the `pr-hygiene` block in [10-comments-commits-and-docs.md](10-comments-commits-and-docs.md).

## Table of Contents

1. [Language and Types](01-language-and-types.md)
2. [Naming](02-naming.md)
3. [Structure and Layering](03-structure-and-layering.md)
4. [File and Function Size](04-file-and-function-size.md)
5. [Error Handling](05-error-handling.md)
6. [Concurrency and Transactions](06-concurrency-and-transactions.md)
7. [Dependencies and Tooling](07-dependencies-and-tooling.md)
8. [Tests](08-tests.md)
9. [Security and Secrets](09-security-and-secrets.md)
10. [Comments, Commits, and Docs](10-comments-commits-and-docs.md)
11. [Formatting](11-formatting.md)

## Enforcement

| Rule | Enforced by |
| --- | --- |
| Formatting, import order | Biome |
| Complexity 10 | Biome `noExcessiveCognitiveComplexity` |
| No explicit `any` | Biome `noExplicitAny` |
| No non-null assertion | Biome `noNonNullAssertion` |
| Types | `tsc` with `strict` and `noUncheckedIndexedAccess` |
| File size, casts, layering, transactions | Review, checklist |