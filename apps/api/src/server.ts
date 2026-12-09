import { app } from "./app";
import { startOrphanAttachmentCleanupSchedule } from "./modules/tickets/attachment-cleanup";
import { env } from "./shared/env";

app.listen(env.PORT);
console.log(`Fasticket API listening on http://localhost:${env.PORT} (${env.APP_ENV})`);

if (!env.IS_TEST) {
  const cleanupSchedule = startOrphanAttachmentCleanupSchedule();
  const stopCleanup = () => cleanupSchedule.stop();
  process.once("SIGINT", stopCleanup);
  process.once("SIGTERM", stopCleanup);
}
