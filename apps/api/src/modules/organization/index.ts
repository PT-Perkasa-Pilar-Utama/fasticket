import { Elysia } from "elysia";
import { categoriesRoutes } from "./categories-routes";
import { divisionsRoutes } from "./divisions-routes";
import { projectsRoutes } from "./projects-routes";

/**
 * Divisions, projects, and ticket categories.
 */
export const organizationModule = new Elysia({ name: "organization" })
  .use(divisionsRoutes)
  .use(projectsRoutes)
  .use(categoriesRoutes);
