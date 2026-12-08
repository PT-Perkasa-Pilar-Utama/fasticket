import { app } from "../../../api/src/app";
import { resolveActorFromSession, usersService } from "../../../api/src/modules/users/service";
import { queryClient } from "../../../api/src/shared/db/client";
import { extractCookieValue, SESSION_COOKIE_NAME } from "../../../api/src/shared/http";

if (Bun.env.APP_ENV !== "test" || !Bun.env.DATABASE_URL?.endsWith("/fasticket_fe01_e2e"))
  throw new Error("Live FE server requires its isolated test database");
// Auth/me is still owned by the pending auth card. This test transport reads the
// same persisted cookie session used by the real Users authorization middleware.
async function session(request: Request): Promise<Response> {
  const token = extractCookieValue(request.headers.get("cookie"), SESSION_COOKIE_NAME);
  const actor = token ? await resolveActorFromSession(token) : null;
  if (!actor)
    return Response.json(
      { error: { code: "UNAUTHENTICATED", message: "Login diperlukan." } },
      { status: 401 },
    );
  const user = await usersService.getUserById(actor.userId);
  return Response.json({ data: { ...user, permissions: [...actor.permissions] } });
}
const server = Bun.serve({
  hostname: "127.0.0.1",
  port: 3301,
  fetch(request) {
    if (new URL(request.url).pathname === "/api/v1/auth/me") return session(request);
    return app.handle(request);
  },
});
async function close() {
  await server.stop(true);
  await queryClient.end();
  process.exit(0);
}
process.on("SIGTERM", () => void close());
process.on("SIGINT", () => void close());
console.log("FE-S1-01 live API listening on 127.0.0.1:3301");
