# FE-S1-08: Ticket UI review

The latest requested visual baseline is the supplied All Tickets, Add Ticket, and ticket-created screenshots, checked against `US 08.svg` in the local design archive. The archive and BA source documents are not committed.

## Changes

- All Ticket includes the reference search/status/category/sort/order filter bar, six table columns, aligned column widths, colored pill statuses, and an eye action. Filters are submitted through the typed API client. The eye action previews fields already returned by the list; full ticket-detail actions remain a separate card.
- Add Ticket uses a full-width Ticket name, Description, and Category, followed by Destination Division and Project side by side. The description control is one line, as shown in Figma. The attachment hint is inside the upload area with a circled plus icon.
- The success dialog uses a green check icon, compact header, label/value rows, inline code-copy action, and an outlined dismissal button. The large filled code panel and detached Copy button were removed.
- Presentation labels follow the user's supplied Figma reference: Ticket name, Create, Ticket created, and Cancel. Payload field names and validation messages keep the BA/API contract.
- Styles are confined to the ticket feature; shared Users, Roles, and Projects dialogs are unchanged.

## Visual evidence

Desktop screenshots use a 1440 by 939 CSS-pixel viewport. Measured form size is 720 by 653; measured success dialog size is 720 by 264. The source SVG plates are approximately 720 by 654 and 720 by 264.

- [All Ticket](FE-S1-08-all-tickets.png)
- [Add Ticket](FE-S1-08-ticket-create.png)
- [Ticket created](FE-S1-08-success.png)
- [Mobile Add Ticket](FE-S1-08-mobile.png)

The reference's sample rows are available as development-only demo fixtures. Actual counts are shown; no fabricated total of 68 is used. Pagination remains six rows per page to match the current API contract, although the Figma example contains seven. Desktop controls follow the SVG reference at 12px; mobile controls retain 16px to prevent iOS input zoom.

## Verification and limits

The standalone US-08 branch passed eight Playwright browser tests, fourteen workspace unit tests, typecheck, and the production build. Official Biome WASM, using the repository configuration, reported no lint errors or formatting differences. Native Biome remains blocked locally by Windows Application Control.

The demo proves frontend behavior. Real backend contracts, permission enforcement, persistence, audit, notifications, and transactional ticket-code issuance remain dependent on the BE cards.
