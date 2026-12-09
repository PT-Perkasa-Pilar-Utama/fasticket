import { Elysia } from "elysia";
import { ticketsRoutes } from "./routes";

/**
 * Ticket lifecycle, code generation, comments, and attachments.
 */
export const ticketsModule = new Elysia({ name: "tickets" }).use(ticketsRoutes);
