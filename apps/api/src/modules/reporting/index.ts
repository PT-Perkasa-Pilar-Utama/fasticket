import { Elysia } from "elysia";
import { reportingRoutes } from "./routes";

export const reportingModule = new Elysia({ name: "reporting" }).use(reportingRoutes);
