# FE-S1-00 follow-up: Demo account switching

The user explicitly requested clickable demo accounts for Admin, User, Agent and Head of Division after the original foundation PR was merged. This follow-up adds account selection to the Demo lokal button and account menu. It introduces no deletion or success-toast implementation into the foundation.

Selecting an account hides protected content while pending queries are cancelled, feature queries are removed and the session is replaced with the selected demo actor. Navigation returns to the protected Dashboard. The demo HTTP data stays in memory, so a ticket created before switching accounts is retained. The selected persona is stored in sessionStorage for page refreshes in the same tab. This is a development fixture, not an authentication mechanism.

The account menu is absent outside --mode demo. Production builds omit the demo-account chunks and fixtures. The profile name, role, initials and navigation update with the actor's effective permissions.

The generic Options primitive can keep a controlled value selected when options arrive asynchronously and can display the current record's option while loading. User-specific wiring and regression tests remain in FE-S1-01.

- [Desktop account menu](FE-S1-00-demo-personas.png)
- [Mobile account menu](FE-S1-00-demo-mobile.png)

Browser tests exercise all four personas, persistence through refresh, and the absence of the switcher in normal mode. Existing session and history protections remain covered. Backend authentication and authorization are outside demo evidence.
