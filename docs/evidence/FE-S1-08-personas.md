# FE-S1-08: Ticket creator personas

Ticket creation requires both ticket.create permission and one of the User, Agent or Head of Division roles. Admin does not receive a New Ticket button, and the creation client rejects Admin even when the session contains ticket.create. The shared TICKET_CREATOR_ROLES constant defines the allowed personas.

HTTP fixture browser tests create tickets as each allowed persona and verify that Admin cannot post through the real client. Existing form and attachment tests run as User. These fixtures exist exclusively under e2e; the application always uses the real HTTP API. Account switching for the local preview stays on the unpublished local branch.

The backend must enforce the same restriction. These frontend checks do not complete separate US-09 row scope or US-10 filter stories.
