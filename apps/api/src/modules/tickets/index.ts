import { Elysia } from "elysia";
import { ticketDetailRoutes } from "./detail-routes";
import { ticketPriorityRoutes } from "./priority-routes";
import { ticketsRoutes } from "./routes";

/**
 * Ticket lifecycle, code generation, comments, and attachments.
 */
export const ticketsModule = new Elysia({ name: "tickets" })
  .use(ticketsRoutes)
  .use(ticketDetailRoutes)
  .use(ticketPriorityRoutes);
