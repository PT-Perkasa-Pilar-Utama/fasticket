# FE-S1-04: Project table and feedback alignment

The supplied Figma screenshots are the visual baseline. The table uses ID, Project Name, Start Date, End Date and Actions. The first four columns share the available width, with a narrow action column. IDs display the returned project identifier in JetBrains Mono. The border is square, headers are 59px high, and ordinary rows are 51px high. Long values wrap; smaller screens scroll horizontally.

- [All Project](FE-S1-04-projects.png)
- [Delete confirmation](FE-S1-04-project-delete.png)
- [Success toast](FE-S1-04-project-toast.png)

The compact confirmation includes the selected project name, warning icon and Cancel/Delete actions. Success feedback floats above the page without shifting the table. Playwright verifies column labels, project IDs, column and row geometry, toast placement, create/edit/delete/cancel behavior, date validation and the active-ticket deletion guard.

Screenshots use 1440 by 939 CSS pixels and show actual demo records and counts. Backend persistence and deletion enforcement remain dependent on BE-S1-04.

Feedback ownership: this feature PR introduces the shared presentation utilities it uses. They are absent from FE-S1-00 after Round 2 finding F4. Feature-specific tests verify its own deletion flow, including focus return after cancellation; no mixed-feature feedback fixture is included.
