# FE-S1-08: Ticket creator personas

Ticket creation requires both ticket.create permission and one of the User, Agent or Head of Division roles. Admin does not receive a New Ticket button and the creation client rejects Admin even when a session contains ticket.create. The shared TICKET_CREATOR_ROLES constant defines the allowed personas. The development demo POST handler applies the same policy.

Browser tests create tickets as each of the three allowed personas, switch back to Admin and verify that the created tickets remain visible without granting creation access. A normal-mode test verifies the Admin restriction independently of the demo permission configuration. Existing ticket form and attachment tests run as User.

- [Admin list without New Ticket](FE-S1-08-admin-list.png)
- [User creation form](FE-S1-08-user-create.png)

The frontend and demo checks do not replace server-side authorization. The backend must enforce the same US-08 persona restriction. This change does not complete the separate US-09 row-scope or US-10 filter stories.
