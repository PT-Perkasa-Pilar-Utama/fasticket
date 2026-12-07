# Spec Decision — Email Delivery

| Field | Content |
| --- | --- |
| **Decision** | **Company SMTP via Nodemailer**, with **Mailpit** in development. Email is used only for password reset. |
| **Date** | 2026-12-07 |
| **Question** | Q-17 |
| **Decider** | Tech Lead (project owner) |

## Reason

The BA requires a reset link by email (AC-24.02) but no email ticket notifications; US-14 is an in-app notification icon. Company SMTP avoids per-email cost, keeps recipient data inside the organization, and lets IT manage the sending domain. Mailpit gives developers a local inbox without sending real mail.

## Decision detail

- Transport: Nodemailer over SMTP with STARTTLS/TLS; credentials from `SMTP_HOST`, `SMTP_PORT`, `SMTP_USER`, `SMTP_PASS`, `SMTP_FROM`.
- Development: Mailpit container; the API points at `mailpit:1025`.
- Reset email contains the reset link and expiry only. The token is never logged.
- A failed send does not reveal whether the email exists; the API keeps the generic response (AC-24.03) and records the failure in the audit log.
- No retry queue in MVP. An operator can resend from the admin UI after the failure is visible.

## Rejected alternatives

| Alternative | Why rejected |
| --- | --- |
| Transactional API | Better deliverability, but recurring cost and a vendor for an internal tool. |
| SMTP + API fallback | More resilient, but two transports and more configuration at this stage. |
| Dev capture only | Cannot deliver a real reset link to production users. |

## Challenge (presented before closing)

SMTP availability and deliverability depend on IT (credentials, SPF/DKIM, relay limits). If IT cannot provide credentials, the reset feature stalls. The Tech Lead accepted this dependency because the company already operates internal mail and no external vendor is desired.

## Consequences

- IT must provide SMTP credentials before the password-reset card is marked done.
- SPF/DKIM alignment is an operational prerequisite, documented in the deployment plan.
- Mailpit is added to the development compose stack; production has no Mailpit service.
- Email is not used for ticket notifications; those stay in-app.
