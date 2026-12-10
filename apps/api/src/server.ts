import { app } from "./app";
import { startAuditRetentionCleanupSchedule } from "./modules/audit/query-service";
import { startOrphanAttachmentCleanupSchedule } from "./modules/tickets/attachment-cleanup";
import { env } from "./shared/env";

app.listen(env.PORT);
console.log(`Fasticket API listening on http://localhost:${env.PORT} (${env.APP_ENV})`);

if (!env.IS_TEST) {
  const cleanupSchedule = startOrphanAttachmentCleanupSchedule();
  const auditRetentionSchedule = startAuditRetentionCleanupSchedule();
  const stopCleanup = () => {
    cleanupSchedule.stop();
    auditRetentionSchedule.stop();
  };
  process.once("SIGINT", stopCleanup);
  process.once("SIGTERM", stopCleanup);
}
