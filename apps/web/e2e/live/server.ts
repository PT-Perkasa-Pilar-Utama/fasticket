import { app } from "../../../api/src/app";

if (Bun.env.APP_ENV !== "test" || !Bun.env.DATABASE_URL?.endsWith("/fasticket_fe01_e2e"))
  throw new Error("Live tests require the isolated database");
app.listen({ hostname: "127.0.0.1", port: 3301 });
