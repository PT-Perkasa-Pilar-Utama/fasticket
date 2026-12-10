import { Elysia } from "elysia";
import { auditRoutes } from "./routes";

export const auditModule = new Elysia({ name: "audit" }).use(auditRoutes);
