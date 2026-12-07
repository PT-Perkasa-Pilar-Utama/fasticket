# Spec Decision — Forms and Validation

| Field | Content |
| --- | --- |
| **Decision** | **TanStack Solid Form** with **TypeBox schemas** from `packages/shared`, a thin TypeBox adapter, Kobalte bindings, custom cross-field/file validators, and a server-error mapper. |
| **Date** | 2026-12-07 |
| **Question** | Q-16 |
| **Decider** | Tech Lead (project owner) |

## Reason

TanStack Solid Form 1.33.6 supports Solid 1.9, gives fine-grained reactive field state, and sits naturally next to TanStack Query. Using the same TypeBox schemas as Elysia keeps one validation source instead of duplicating rules into Zod. Kobalte primitives are controlled components, so TanStack Form's field bindings keep Select, Checkbox, and the permission matrix clean.

## Decision detail

1. **Thin adapter** in `packages/shared/src/forms/`: `validate(schema, value)` uses TypeBox `Value.Errors` and returns `{ fieldErrors, formErrors }`. Messages come from an explicit catalog keyed by `(path, errorType)` so BA copy is reproduced verbatim. No global `Value.SetErrorFunction` monkey-patching.
2. **Kobalte integration**: field bindings for Select, Checkbox, and the US-02 permission matrix; no duplicate local state.
3. **Cross-field and file rules** are custom TanStack validators: `End Date > Start Date` (US-04), password confirmation (US-24), and multi-file total size/type (US-08). Shared constants supply the 10 MB and JPG/JPEG/PNG limits. The Elysia handler validates the same rules again.
4. **Server error mapping**: one envelope `{ code, message, fields? }` plus `mapServerErrors(form, error)` to field errors or a toast (for example duplicate username/email).
5. **Isolation**: all TanStack Form bindings live under `apps/web/src/lib/forms/` so a library upgrade or swap touches one folder.

## Rejected alternatives

| Alternative | Why rejected |
| --- | --- |
| Modular Forms + TypeBox | Solid-native, but a smaller ecosystem and an adapter effort comparable to TanStack Form. |
| Native signals | No dependency, but repeats validation and field state code across 24 stories. |
| TanStack Form + Zod | Strong DX, but duplicates the TypeBox rules and creates two sources of truth. |
| Felte + Zod | Mature and light, but the same schema duplication. |

## Challenge (presented before closing)

TanStack Form v1 is still moving, and TypeBox error paths for nested objects and arrays need careful mapping. The Tech Lead accepted these risks with the adapter isolation, pinned versions, and the tests below.

## Consequences

- Dependencies: `@tanstack/solid-form@1.33.6` in web; `@sinclair/typebox@0.34.52` in shared and api.
- Required tests: adapter mapping, cross-field rules, file accumulation, server-error mapping.
- Frontend validation is UX only; the backend remains authoritative.
- File validation is separate from the JSON schema because `File` is not a JSON value.
