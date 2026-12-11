# FE-S1-24: Password reset pages

Branch: feat/FE-S1-24-password-reset. Base: origin/dev. Assignee: Azis.

## Scope

Pages `/forgot-password` and `/reset-password?token=...`, following the spec contract (02-authentication 2.5, 2.6).

## Copy that differs from the mockup

Submit buttons read "Send Reset Link" and "Reset Password" (mockup: "Log In"). The email placeholder reads "Input email". The confirmation error reads "Confirm New Password is Required". These need confirmation.

## Open points

- The link format `/reset-password?token=` is assumed.
- No endpoint checks a token on open, so "Link expired" shows only when the token is missing or after a rejected submit.

## Verification

Unit: `features/auth/reset.test.ts` (email and password validation).
Not done: browser tests, and any check against the real API, because BE-S1-24 is not merged into dev.
