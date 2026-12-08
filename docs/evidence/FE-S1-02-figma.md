# FE-S1-02: Role dialog alignment

The supplied Figma screenshots are the visual baseline. Add Role and Edit Role use a 720px dialog, compact inputs, module labels on the left and four CRUD checkboxes per row on the right. Additional actions occupy a second row. View Permission displays plain text values and a non-editable matrix; selected checkboxes retain the blue appearance. The footer divider is inset. On mobile, module names precede a two-column checkbox grid and the dialog scrolls vertically.

Presentation copy follows the screenshots, including Add Role, View Permission, Username and the exported input placeholders. Description remains optional under the API contract, so it has no required marker. The contract's workflow.execute permission remains available in addition to the actions shown in the example design. No API permission key or validation rule was removed.

- [Add Role](FE-S1-02-role-create.png)
- [Edit Role](FE-S1-02-role-edit.png)
- [View Permission](FE-S1-02-role-permissions.png)
- [Delete confirmation](FE-S1-02-role-delete.png)
- [Success toast](FE-S1-02-role-toast.png)
- [Mobile form](FE-S1-02-role-mobile.png)

Role CRUD, cancellation, read-only behavior, matrix alignment, compact dimensions and mobile dismissal pass Playwright verification. Desktop screenshots use 1440 by 939 CSS pixels; mobile uses 390 by 844. The frontend demo does not prove backend persistence or permission enforcement.

Feedback ownership: this feature PR introduces the shared presentation utilities it uses. They are absent from FE-S1-00 after Round 2 finding F4. Feature-specific tests verify its own deletion flow, including focus return after cancellation; no mixed-feature feedback fixture is included.
