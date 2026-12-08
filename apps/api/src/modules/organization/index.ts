import { Elysia } from "elysia";
import { divisionsRoutes } from "./divisions-routes";

/**
 * Divisions, projects, and ticket categories.
 */
export const organizationModule = new Elysia({ name: "organization" }).use(divisionsRoutes);
