import {
  ForgotPasswordInputSchema,
  LoginInputSchema,
  RegisterInputSchema,
  ResetPasswordInputSchema,
} from "@fasticket/shared";
import { Elysia } from "elysia";
import {
  assertCsrfOrigin,
  createRequestId,
  extractCookieValue,
  extractRequestMeta,
  SESSION_COOKIE_NAME,
} from "../../shared/http";
import { type LoginService, loginService } from "./login-service";
import { type PasswordResetService, passwordResetService } from "./password-reset-service";
import { type RegistrationService, registrationService } from "./register-service";

export function createIdentityRoutes(
  regService: RegistrationService = registrationService,
  authLoginService: LoginService = loginService,
  resetService: PasswordResetService = passwordResetService,
) {
  return new Elysia({ name: "identity-routes", prefix: "/api/v1/auth" })
    .get("/divisions", async ({ request }) => {
      const meta = extractRequestMeta(request, createRequestId());
      const items = await regService.listDivisions(meta);
      return { data: items };
    })
    .post(
      "/register",
      async ({ request, body, set }) => {
        assertCsrfOrigin(request);
        const meta = extractRequestMeta(request, createRequestId());
        const created = await regService.register(body, meta);
        set.status = 201;
        return { data: created };
      },
      { body: RegisterInputSchema },
    )
    .post(
      "/login",
      async ({ request, body, set }) => {
        assertCsrfOrigin(request);
        const meta = extractRequestMeta(request, createRequestId());
        const previousToken = extractCookieValue(
          request.headers.get("cookie"),
          SESSION_COOKIE_NAME,
        );
        const result = await authLoginService.login(body, previousToken, meta);
        set.headers["set-cookie"] = result.cookieHeader;
        return {
          data: {
            user: result.user,
            permissions: result.permissions,
          },
        };
      },
      { body: LoginInputSchema },
    )
    .post("/logout", async ({ request, set }) => {
      assertCsrfOrigin(request);
      const meta = extractRequestMeta(request, createRequestId());
      const rawToken = extractCookieValue(request.headers.get("cookie"), SESSION_COOKIE_NAME);
      const { cookieHeader } = await authLoginService.logout(rawToken, meta);
      set.headers["set-cookie"] = cookieHeader;
      set.status = 204;
      return null;
    })
    .get("/me", async ({ request }) => {
      const rawToken = extractCookieValue(request.headers.get("cookie"), SESSION_COOKIE_NAME);
      const actor = await authLoginService.getCurrentActor(rawToken);
      return { data: actor };
    })
    .post(
      "/forgot-password",
      async ({ request, body, set }) => {
        assertCsrfOrigin(request);
        const meta = extractRequestMeta(request, createRequestId());
        const result = await resetService.forgotPassword(body, meta);
        set.status = 202;
        return { data: result };
      },
      { body: ForgotPasswordInputSchema },
    )
    .post(
      "/reset-password",
      async ({ request, body }) => {
        assertCsrfOrigin(request);
        const meta = extractRequestMeta(request, createRequestId());
        const result = await resetService.resetPassword(body, meta);
        return { data: result };
      },
      { body: ResetPasswordInputSchema },
    );
}

export const identityRoutes = createIdentityRoutes();
