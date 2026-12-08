# FE-S1-00: Round 1 review corrections

Review source: [Tech Lead request changes](https://github.com/PT-Perkasa-Pilar-Utama/fasticket/pull/11#pullrequestreview-6233884555), reviewed commit a38a168.

## F1: Logout and browser history

Successful logout and HTTP 401 responses end the local session before navigation: protected UI is removed, pending queries are cancelled, the shared QueryClient is cleared, and the current history entry is replaced with /login. Shells hide protected UI on pagehide. A document restored from the browser back/forward cache removes cached feature queries and resets the session query before displaying protected content again. Failed logout leaves the current session available and reports an error.

Regression tests create two protected document entries, log out, then use browser Back to reach the earlier entry. That entry must obtain another session response and return to login after HTTP 401. A separate browser lifecycle test dispatches persisted pagehide/pageshow events to exercise the back/forward-cache recovery path explicitly.

## F2: Effective permissions

Navigation and direct-route guards share the route-to-permission definitions in navigation.ts. The Admin role name has no bypass. Dashboard requires ticket.read, matching its navigation item; unknown route mappings deny access. Browser tests deny a directly opened Dashboard to an authenticated Admin with no effective permissions, and allow a User with ticket.read.

## F3: Registered redirect destination

The legacy /tickets/new alias redirects to /tickets when the ticket feature is registered. In the standalone app-shell branch, it falls back to the registered protected Dashboard at /. It does not add a ticket feature or declare AC-08 implementation. The browser test checks that the destination renders a working page in either composition.

## Visual evidence

- [Standalone app shell](FE-S1-00-shell.png)
- [Admin without effective permission](FE-S1-00-permission-denied.png)

These screenshots use a 1440 by 939 CSS-pixel viewport. Feature pages remain in their owning PRs.

## Verification

- At Round 1 commit 565dcd1, 9 Playwright browser tests passed. Round 2 removes the feature-specific feedback test from this card; the remaining 8 foundation/session tests pass. See [Round 2 scope correction](FE-S1-00-review-r2.md).
- Workspace typecheck, 9 unit tests and production build passed.
- Official Biome WASM 2.6.10 with repository configuration: zero errors and zero formatting differences. Native Biome remains blocked locally by Windows Application Control.
- git diff origin/dev --check passed after removing the trailing whitespace noted in the font license. License wording is unchanged.

Normal-mode authentication responses are stubbed at the HTTP boundary. These checks prove frontend session handling, not backend session revocation or server-side permission enforcement. Tech Lead approval remains pending re-review.
