# FE-S1-01: User form and feedback revisions

- Edit User renders its current division and role immediately, and keeps their IDs selected after asynchronous options load. A normal-mode HTTP regression verifies the unchanged division ID in the submitted PATCH payload.
- Delete confirmation identifies the selected user by name, rather than username.
- Success notifications dismiss after 3000 milliseconds and have a close icon at the top right. A browser clock test verifies visibility at 2999 milliseconds, dismissal at 3000 milliseconds, manual dismissal and repeat notifications.
- New demo users receive monotonic USR-xxx identifiers. The four demo personas occupy USR-001 through USR-004; the next created account is USR-005. Deleted IDs are not recycled in the same demo session.

[Edit division](FE-S1-01-edit-division.png), [delete name](FE-S1-01-user-delete.png), [dismissible notification](FE-S1-01-user-toast.png).

Formatted IDs apply to generated demo fixtures. The current production API contract defines id as a UUID; backend identifiers are passed through unchanged for reads and mutations. This frontend change does not invent a separate production display-code contract.
