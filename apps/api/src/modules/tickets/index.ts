import { Elysia } from "elysia";
import { ticketAssignRoutes } from "./assign-routes";
import { ticketAttachmentRoutes } from "./attachment-routes";
import { ticketCommentsRoutes } from "./comments-routes";
import { ticketConfirmRoutes } from "./confirm-routes";
import { ticketDeleteRoutes } from "./delete-routes";
import { ticketDetailRoutes } from "./detail-routes";
import { ticketFixedRoutes } from "./fixed-routes";
import { ticketMonitorRoutes } from "./monitor-routes";
import { ticketOptionsRoutes } from "./options-routes";
import { ticketPendingRoutes } from "./pending-routes";
import { ticketPriorityRoutes } from "./priority-routes";
import { ticketsRoutes } from "./routes";

/**
 * Ticket lifecycle, code generation, comments, and attachments.
 */
export const ticketsModule = new Elysia({ name: "tickets" })
  .use(ticketOptionsRoutes)
  .use(ticketsRoutes)
  .use(ticketMonitorRoutes)
  .use(ticketDetailRoutes)
  .use(ticketCommentsRoutes)
  .use(ticketPriorityRoutes)
  .use(ticketAssignRoutes)
  .use(ticketPendingRoutes)
  .use(ticketFixedRoutes)
  .use(ticketConfirmRoutes)
  .use(ticketAttachmentRoutes)
  .use(ticketDeleteRoutes);
