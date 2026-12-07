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

export const app = new Elysia({ name: "fasticket-api" })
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
  .use(reportingModule)
  .onError(({ code, error, set }) => {
    if (code === "NOT_FOUND") {
      set.status = 404;
      return { error: "Not found" };
    }
    console.error(error);
    set.status = 500;
    return { error: "Internal server error" };
  });

if (env.RESET_STATE_ENABLED) {
  app.post("/__test/reset-state", () => ({
    ok: true,
    note: "Reserved for the test harness; destructive reset is implemented with the first feature card.",
  }));
}

export type App = typeof app;
