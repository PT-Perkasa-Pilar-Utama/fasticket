import { Elysia } from "elysia";
import { notificationsRoutes } from "./routes";

export const notificationsModule = new Elysia({ name: "notifications" }).use(notificationsRoutes);
