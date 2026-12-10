import { type Static, Type } from "@sinclair/typebox";
import { UuidStringSchema } from "./common";
import { TicketStatusSchema } from "./tickets";

export const DashboardRefSchema = Type.Object({
  id: UuidStringSchema,
  name: Type.String(),
});

export type DashboardRefDto = Static<typeof DashboardRefSchema>;

export const DashboardDivisionCountSchema = Type.Object({
  division: DashboardRefSchema,
  count: Type.Integer({ minimum: 0 }),
});

export type DashboardDivisionCountDto = Static<typeof DashboardDivisionCountSchema>;

export const DashboardRecentTicketSchema = Type.Object({
  id: UuidStringSchema,
  code: Type.String(),
  title: Type.String(),
  description: Type.String(),
  status: TicketStatusSchema,
  category: DashboardRefSchema,
  project: Type.Union([DashboardRefSchema, Type.Null()]),
  createdAt: Type.String(),
});

export type DashboardRecentTicketDto = Static<typeof DashboardRecentTicketSchema>;

export const DashboardByStatusSchema = Type.Object({
  Open: Type.Integer({ minimum: 0 }),
  Acknowledged: Type.Integer({ minimum: 0 }),
  "In Progress": Type.Integer({ minimum: 0 }),
  Pending: Type.Integer({ minimum: 0 }),
  Fixed: Type.Integer({ minimum: 0 }),
  Done: Type.Integer({ minimum: 0 }),
});

export type DashboardByStatusDto = Static<typeof DashboardByStatusSchema>;

export const DashboardSummaryDtoSchema = Type.Object({
  total: Type.Integer({ minimum: 0 }),
  byStatus: DashboardByStatusSchema,
  byDivision: Type.Array(DashboardDivisionCountSchema),
  recentTickets: Type.Array(DashboardRecentTicketSchema),
});

export type DashboardSummaryDto = Static<typeof DashboardSummaryDtoSchema>;
