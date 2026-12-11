# FE-S1-24: Password reset pages

Branch: feat/FE-S1-24-password-reset. Base: origin/dev. Assignee: Azis.

## Scope

Pages `/forgot-password` and `/reset-password?token=...`, following the spec contract (02-authentication 2.5, 2.6).

## Copy that differs from the mockup

Submit buttons read "Send Reset Link" and "Reset Password" (mockup: "Log In"). The email placeholder reads "Input email". The confirmation error reads "Confirm New Password is Required". These need confirmation.

## Open points

- No endpoint checks a token on open, so "Link expired" shows only when the token is missing or after a rejected submit.

## Verification

Unit: `features/auth/reset.test.ts` (email and password validation).
Browser: `e2e/fe-24.spec.ts` (stubbed). Live: `e2e/live/fe-24.live.ts`. The live test inserts reset tokens directly, so email delivery is not verified.

## Review round 1

- Browser tests: `e2e/fe-24.spec.ts` covers AC-24.01 to AC-24.06 and AC-24.09 to AC-24.11 against a stubbed API. AC-24.07 and AC-24.08 (login with the new or old password) need the real API.
- Expiry is known only after submit: the spec has no token check, so a non-empty expired token shows the form first. This needs owner approval or a BE contract change.
- Copy is not confirmed yet. The link format matches the BE email link.
