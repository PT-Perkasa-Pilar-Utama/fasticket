import { Elysia } from "elysia";

/**
 * In-app notifications produced by ticket domain events.
 * Feature cards add routes and services here; this module stays empty until then.
 */
export const notificationsModule = new Elysia({ name: "notifications" });
