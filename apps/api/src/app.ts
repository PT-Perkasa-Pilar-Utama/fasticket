import { cors } from "@elysiajs/cors";
import { Elysia } from "elysia";
import { auditModule } from "./modules/audit";
import { identityModule } from "./modules/identity";
import { notificationsModule } from "./modules/notifications";
import { organizationModule } from "./modules/organization";
import { reportingModule } from "./modules/reporting";
import { ticketsModule } from "./modules/tickets";
import { usersModule } from "./modules/users";
import { workflowModule } from "./modules/workflow";
import { queryClient } from "./shared/db/client";
import { env } from "./shared/env";
import { buildErrorResponse } from "./shared/error-handler";
import { createRequestId } from "./shared/http";

export const app = new Elysia({ name: "fasticket-api" })
  .derive({ as: "global" }, ({ set }) => {
    const requestId = createRequestId();
    set.headers["x-request-id"] = requestId;
    return { requestId };
  })
  .onError({ as: "global" }, ({ code, error, set, requestId }) => {
    const effectiveRequestId = requestId ?? createRequestId();
    set.headers["x-request-id"] = effectiveRequestId;
    const mapped = buildErrorResponse(code, error, effectiveRequestId);
    if (mapped.retryAfterSeconds !== undefined) {
      set.headers["retry-after"] = String(mapped.retryAfterSeconds);
    }
    set.status = mapped.status;
    return mapped.body;
  })
  .use(
    cors({
      origin: env.CORS_ORIGINS,
      credentials: true,
    }),
  )
  .get("/healthz", () => ({ status: "ok" as const }))
  .get("/readyz", async ({ set }) => {
    try {
      await queryClient.unsafe("select 1");
      return { status: "ready" as const };
    } catch {
      set.status = 503;
      return { status: "not-ready" as const };
    }
  })
  .use(identityModule)
  .use(usersModule)
  .use(organizationModule)
  .use(ticketsModule)
  .use(workflowModule)
  .use(notificationsModule)
  .use(auditModule)
  .use(reportingModule);

if (env.RESET_STATE_ENABLED) {
  app.post("/__test/reset-state", () => ({
    ok: true,
    note: "Reserved for the test harness; destructive reset is implemented with the first feature card.",
  }));
}

export type App = typeof app;
