import { Elysia } from "elysia";
import { authenticateRequest, type SessionResolver } from "../../shared/auth";
import { resolveActorFromSession } from "../users/service";
import { type ReportingService, reportingService } from "./service";

export interface ReportingRoutesDeps {
  service: ReportingService;
  resolveSession: SessionResolver;
}

export function createReportingRoutes(deps: ReportingRoutesDeps) {
  return new Elysia({ name: "reporting-routes", prefix: "/api/v1" }).get(
    "/dashboard",
    async ({ request }) => {
      const actor = await authenticateRequest(request, deps.resolveSession);
      const data = await deps.service.getDashboard(actor);
      return { data };
    },
  );
}

export const reportingRoutes = createReportingRoutes({
  service: reportingService,
  resolveSession: resolveActorFromSession,
});
