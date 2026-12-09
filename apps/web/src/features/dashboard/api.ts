import type { TicketStatus } from "@fasticket/shared";
import { contractClient, type Endpoint, unwrap } from "../../lib/client";
export interface RecentTicket {
  id: string;
  code: string;
  title: string;
  status: TicketStatus;
  category: { id: string; name: string };
  project: { id: string; name: string } | null;
  createdAt: string;
}
export interface DashboardData {
  total: number;
  byStatus: Record<TicketStatus, number>;
  byDivision: { division: { id: string; name: string }; count: number }[];
  recentTickets: RecentTicket[];
}
export interface Preview extends RecentTicket {
  description: string;
}
type Routes = {
  api: {
    v1: {
      dashboard: { get: Endpoint<unknown, { data: DashboardData }> };
      tickets: { ":id": { get: Endpoint<unknown, { data: Preview }> } };
    };
  };
};
const api = contractClient<Routes>().api.v1;
export async function loadDashboard(): Promise<DashboardData> {
  const result = unwrap(await api.dashboard.get());
  if (!result) throw new Error("Dashboard tidak tersedia.");
  return result.data;
}
export async function loadPreview(id: string): Promise<Preview> {
  const result = unwrap(await api.tickets({ id }).get());
  if (!result) throw new Error("Tiket tidak tersedia.");
  return result.data;
}
