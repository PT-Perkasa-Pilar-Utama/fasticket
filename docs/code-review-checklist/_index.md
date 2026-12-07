# Code Review Checklist — FasTicket

**Version:** 1.0  
**Date:** 2026-12-07  
**Author:** Tech Lead  
**Status:** Active  
**Phase:** Build

Walk the sections in order on every pull request. Each item is binary: it holds, or it is a finding with a file and line. Link the finding to the rule behind the item.

## What CI Already Covers

| Gate | Command | Tag |
| --- | --- | --- |
| TypeScript | `bun run typecheck` | (CI) |
| Format, imports, complexity 10, no `any`, no `!` | `bun run lint` | (CI) |
| Unit and integration tests | `bun run test` | (CI) |
| Web build | `bun run build` | (CI) |

Manual review focuses on boundaries, rules, security, contracts, and tests that tools cannot judge.

## Table of Contents

1. [Scope](01-scope.md)
2. [Architecture](02-architecture.md)
3. [Correctness](03-correctness.md)
4. [Security](04-security.md)
5. [API Contract](05-api-contract.md)
6. [Tests](06-tests.md)
7. [Commits and Docs](07-commits-and-docs.md)