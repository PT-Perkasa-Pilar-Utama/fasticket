# US16 monitor presentation and copy

Date: 10 December 2026. Decision owner: frontend project owner Derrr805.

During PR #41 Round 1, the owner explicitly confirmed the supplied Figma presentation: keep the Search ticket heading button opening the Check Ticket Status modal, with the existing Search Tickets field alongside it to filter the ten displayed Recent Tickets. This accepts the Figma presentation in place of a literal floating search bar mentioned in AC-16.01. These are separate actions; the local recent-list filter must remain functional.

Keep Figma English labels and information headings. The submit label is Check as separately requested by the owner based on the BA. Keep Check while pending, expose aria-busy and disable submission; no additional mixed-language loading label is needed. Validation and API error messages retain the canonical Indonesian contract wording rather than translating server responses.
