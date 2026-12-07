# 02 — Architecture

- [ ] Handlers parse, authorize, call one service, and map the response; no business rule or SQL in the handler. See [3.3](../coding-standard/03-structure-and-layering.md#33-handlers-stay-thin).
- [ ] The dependency direction is route to service to repository; no reverse call and no Drizzle in a route. See [3.2](../coding-standard/03-structure-and-layering.md#32-dependencies-point-inward).
- [ ] The module touches only its own tables; cross-module reads use the owner's service. See [3.4](../coding-standard/03-structure-and-layering.md#34-one-owner-per-table).
- [ ] No import of another module's repository or internal helper. See [3.5](../coding-standard/03-structure-and-layering.md#35-no-cross-module-internals).
- [ ] `packages/shared` contains no Elysia, Drizzle, Solid, or Bun import. See [3.6](../coding-standard/03-structure-and-layering.md#36-shared-package-stays-framework-free).
- [ ] Frontend components use the Eden client or a TanStack Query wrapper; no direct `fetch`. See [3.7.2](../coding-standard/03-structure-and-layering.md#372-one-api-client).
- [ ] Server data lives in TanStack Query; no duplicated copy in a signal. See [3.7.3](../coding-standard/03-structure-and-layering.md#373-server-state-in-tanstack-query).
- [ ] A new wrapper translates, enforces a policy, or isolates an external system; pass-through wrappers are deleted. See [3.8.3](../coding-standard/03-structure-and-layering.md#383-wrappers-must-earn-their-place).
- [ ] A file at or above 250 lines is split by feature, not moved into a shared utility bucket. See [4.2](../coding-standard/04-file-and-function-size.md#42-split-by-feature-not-by-utility).
- [ ] Functions stay under 50 lines and complexity stays at 10 or below. See [5.1](../coding-standard/04-file-and-function-size.md#51-keep-cognitive-complexity-at-10-or-below) (CI).