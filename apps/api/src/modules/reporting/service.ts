import type { DashboardSummaryDto } from "@fasticket/shared";
import type { Actor } from "../../shared/auth";
import { getScopedDashboardSummary } from "../tickets/dashboard-service";

export interface ReportingServiceDeps {
  getDashboardSummary: (actor: Actor) => Promise<DashboardSummaryDto>;
}

export interface ReportingService {
  getDashboard(actor: Actor): Promise<DashboardSummaryDto>;
}

export function createReportingService(deps: ReportingServiceDeps): ReportingService {
  return {
    async getDashboard(actor): Promise<DashboardSummaryDto> {
      return deps.getDashboardSummary(actor);
    },
  };
}

export const reportingService = createReportingService({
  getDashboardSummary: getScopedDashboardSummary,
});
