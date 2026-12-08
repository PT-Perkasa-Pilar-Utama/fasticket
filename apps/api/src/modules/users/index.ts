import { Elysia } from "elysia";
import { usersRoutes } from "./routes";

/**
 * User CRUD, role CRUD, and the dynamic permission matrix.
 */
export const usersModule = new Elysia({ name: "users" }).use(usersRoutes);
