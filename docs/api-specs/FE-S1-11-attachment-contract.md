# FE-S1-11: proposed attachment metadata contract

Date: 2026-12-09. State: FE requirement accepted by the user; BE implementation and TL contract review pending.

AC-11.02 and AC-11.10 require viewing and downloading ticket attachments. The current BE-S1-11 response has attachmentCount but no attachment IDs, names or sizes. There is no documented metadata-list GET endpoint, so the frontend cannot construct authenticated download requests from the current payload.

Proposed additive change to GET /api/v1/tickets/:id:

```ts
attachments: Array<{
  id: string;
  originalName: string;
  mimeType: "image/jpeg" | "image/png";
  sizeBytes: number;
}>;
```

Return an empty array when there are no attachments. Apply the parent ticket scope before returning metadata. Never expose storageKey or sha256. Existing GET /api/v1/attachments/:id remains the authenticated bytes endpoint and preserves its nosniff, private/no-store and attachment headers.

The FE accepts the additive array and renders image preview plus download controls. Until BE supplies it, attachmentCount > 0 produces an explicit unavailable message while keeping the rest of the detail usable; no filenames, IDs or links are fabricated. Boundary browser tests prove the binary parser and UI with metadata present. Live screenshot and real-API evidence do not claim metadata delivery, preview or download end to end.

The BE owner should extend its shared TicketDto schema and repository mapping in BE-S1-11, then rerun the FE live test with a real image fixture. No backend service/repository or shared backend schema is changed by this FE proposal.
