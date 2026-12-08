import { RegisterInputSchema } from "@fasticket/shared";
import { Elysia } from "elysia";
import { assertCsrfOrigin, createRequestId, extractRequestMeta } from "../../shared/http";
import { type RegistrationService, registrationService } from "./register-service";

export function createIdentityRoutes(regService: RegistrationService = registrationService) {
  return new Elysia({ name: "identity-routes", prefix: "/api/v1/auth" }).post(
    "/register",
    async ({ request, body, set }) => {
      assertCsrfOrigin(request);
      const meta = extractRequestMeta(request, createRequestId());
      const created = await regService.register(body, meta);
      set.status = 201;
      return { data: created };
    },
    { body: RegisterInputSchema },
  );
}

export const identityRoutes = createIdentityRoutes();
