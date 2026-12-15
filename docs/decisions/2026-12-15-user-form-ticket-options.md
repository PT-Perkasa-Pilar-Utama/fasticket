# User-form and ticket-option audit fixes

Date: 2026-12-15. Frontend owner: Darrel. References: issues #78, #79, #80; FE-S1-00, FE-S1-01, FE-S1-08, FE-S1-10.

The owner explicitly requested one new branch/PR from dev for the combined audit fixes.

- For duplicate Username and Email, use the supplied Figma copy verbatim: "Username was already existed" and "Email was already existed". Render each below its input with an invalid border; map stable API error codes in the FE without rewriting API messages. Keep clearing only the duplicate field, as in the existing flow.
- The Add User empty Role option reads "Select Role". Its value stays empty and omission of roleId still defaults to User under AC-01.13. Edit User retains its actual role without an empty option.
- Issue #78: the owner selected option A. Disable Role for the actor's own account and show "Tidak dapat mengubah role akun sendiri". Self profile updates omit roleId. This is a UI guard; direct API requests retain existing session revocation behavior. No new server guard, session exception or login/logout change is authorized.
- Issue #79: render only groups with at least one permitted link whose route is available. Empty/loading permissions yield no group headings. Direct-route authorization remains unchanged.
- Issue #80: the owner approved preparing FE calls and a contract for three independent GET operations under /api/v1/ticket-options: categories (ticket.read OR ticket.create), divisions and projects (ticket.create). Independent requests allow project failure to remain nonblocking. Implementation of these endpoints belongs to the BE owner and remains TODO. Management catalog access and seed permissions stay unchanged.
- Missing or failed project options disable only that select. Create remains available once required categories/divisions are ready, and a failed Project query causes projectId to be omitted. Required-option denial blocks submission; errors distinguish denied access from other load failures and provide manual retry.

The new FE must not be merged/deployed before the BE ticket-option operations are implemented, reviewed and integrated. Issue #80 remains open until its BE acceptance criteria and live integration evidence pass. HTTP-fixture tests prove FE behavior against this agreed contract, not backend authorization. The PR is open for review and explicitly lists this dependency.
