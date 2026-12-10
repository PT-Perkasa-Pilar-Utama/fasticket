# FE-S1-08 copy-code toast correction

10 December 2026. Scope: AC-08.03. Branch starts directly from dev aaa412c.

Ticket creation success now uses the shared Toast for clipboard success instead of inserting an inline Notice into the modal. The toast matches the supplied Figma position, green check icon, green border/background, 8px radius and exact Ticket Code Copied to Clipboard wording. It stays visible above the overlay, can be dismissed through its close button while the dialog is open, and disappears automatically after three seconds. The modal keeps its original geometry. Failed clipboard access renders an accessible error without claiming success. Each copy attempt clears the previous feedback.

Verification: workspace typecheck, 131 unit/API/shared/web tests and production build passed. Official Biome 2.6.10 WASM reports zero diagnostics for changed source/test files (native binary is restricted by Windows Application Control; CI verifies native checks). Seven ticket-create browser scenarios passed using HTTP fixtures. They verify clipboard contents, toast position/radius/icon, unchanged modal geometry, clickable dismissal, automatic timeout, mobile width and clipboard failure. This is UI-only evidence, not a new live backend/database verification claim.

The existing filter/view test still assumed the obsolete preview dialog. Its assertion now checks the current detail-route navigation and Back to tickets link; detail content has separate tests. Application navigation is unchanged by this fix.

Screenshot: FE-S1-08-copy-toast.png (1440 x 939). Reproduce: start the normal web app and run bunx playwright test e2e/ticket-create.spec.ts with its baseURL pointed at that server. No API, permissions, shared Toast implementation or demo runtime changes are part of this branch.
