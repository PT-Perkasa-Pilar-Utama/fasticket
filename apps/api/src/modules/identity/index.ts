import { Elysia } from "elysia";
import { identityRoutes } from "./routes";

/**
 * Login, logout, registration, password reset, and session lifecycle.
 */
export const identityModule = new Elysia({ name: "identity" }).use(identityRoutes);
