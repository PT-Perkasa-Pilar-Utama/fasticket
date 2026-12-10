# US16 monitor presentation and copy

Date: 10 December 2026. Decision owner: frontend project owner Derrr805.

The owner's latest screenshot-based correction supersedes the earlier Round 1 choice to keep two search controls: remove the left Search Tickets field and use only the right Search ticket heading button opening the Check Ticket Status modal, as shown in Figma. The temporary US15 Recent Tickets text filter is retired; remove its search/setSearch state, filter predicate and unused styles, and update the FE15 regression test accordingly. The ten Recent Tickets remain visible and their detail preview remains functional. This accepts the Figma presentation in place of a literal floating search bar mentioned in AC-16.01.

Keep Figma English labels and information headings. The submit label is Check as separately requested by the owner based on the BA. Keep Check while pending, expose aria-busy and disable submission; no additional mixed-language loading label is needed. Validation and API error messages retain the canonical Indonesian contract wording rather than translating server responses.
