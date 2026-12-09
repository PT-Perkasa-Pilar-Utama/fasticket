import { readdir, stat } from "node:fs/promises";
import { join } from "node:path";
import { env } from "../../shared/env";
import { type AttachmentStore, localAttachmentStore } from "./attachment-store";
import { drizzleTicketsRepository } from "./repository";

const DEFAULT_ORPHAN_MIN_AGE_MS = 60 * 60 * 1000;
export const DEFAULT_ORPHAN_CLEANUP_INTERVAL_MS = 24 * 60 * 60 * 1000;

export interface StoredFileEntry {
  storageKey: string;
  mtimeMs: number;
}

export interface OrphanCleanupDeps {
  listStoredFiles: () => Promise<StoredFileEntry[]>;
  listReferencedAttachmentKeys: (storageKeys: readonly string[]) => Promise<Set<string>>;
  deleteStoredFile: (storageKey: string) => Promise<void>;
  nowMs: () => number;
}

export interface OrphanCleanupResult {
  scannedCount: number;
  deletedKeys: string[];
}

export async function listLocalUploadFiles(
  uploadDir: string = env.UPLOAD_DIR,
): Promise<StoredFileEntry[]> {
  let ticketDirs: string[];
  try {
    ticketDirs = await readdir(uploadDir);
  } catch {
    return [];
  }

  const entries: StoredFileEntry[] = [];
  for (const ticketDir of ticketDirs) {
    const dirPath = join(uploadDir, ticketDir);
    let files: string[];
    try {
      files = await readdir(dirPath);
    } catch {
      continue;
    }
    for (const fileName of files) {
      const fullPath = join(dirPath, fileName);
      const info = await stat(fullPath);
      if (info.isFile()) {
        entries.push({
          storageKey: `${ticketDir}/${fileName}`,
          mtimeMs: info.mtimeMs,
        });
      }
    }
  }
  return entries;
}

/**
 * Deletes uploaded files older than `minAgeMs` that have no matching row in
 * `ticket_attachments` (e.g., after a process crash before DB commit).
 */
export async function cleanupOrphanAttachmentFiles(
  minAgeMs: number = DEFAULT_ORPHAN_MIN_AGE_MS,
  deps: OrphanCleanupDeps = {
    listStoredFiles: () => listLocalUploadFiles(env.UPLOAD_DIR),
    listReferencedAttachmentKeys: (keys) =>
      drizzleTicketsRepository.listReferencedAttachmentKeys(keys),
    deleteStoredFile: (key) => localAttachmentStore.delete(key),
    nowMs: () => Date.now(),
  },
): Promise<OrphanCleanupResult> {
  const cutoffMs = deps.nowMs() - minAgeMs;
  const allFiles = await deps.listStoredFiles();
  const candidates = allFiles.filter((file) => file.mtimeMs <= cutoffMs);
  if (candidates.length === 0) {
    return { scannedCount: allFiles.length, deletedKeys: [] };
  }

  const referenced = await deps.listReferencedAttachmentKeys(
    candidates.map((file) => file.storageKey),
  );
  const orphanKeys = candidates
    .map((file) => file.storageKey)
    .filter((key) => !referenced.has(key));

  await Promise.all(orphanKeys.map((key) => deps.deleteStoredFile(key)));
  return { scannedCount: allFiles.length, deletedKeys: orphanKeys };
}

export function createOrphanCleanupRunner(attachmentStore: AttachmentStore = localAttachmentStore) {
  return (minAgeMs: number = DEFAULT_ORPHAN_MIN_AGE_MS) =>
    cleanupOrphanAttachmentFiles(minAgeMs, {
      listStoredFiles: () => listLocalUploadFiles(env.UPLOAD_DIR),
      listReferencedAttachmentKeys: (keys) =>
        drizzleTicketsRepository.listReferencedAttachmentKeys(keys),
      deleteStoredFile: (key) => attachmentStore.delete(key),
      nowMs: () => Date.now(),
    });
}

export interface OrphanCleanupScheduleOptions {
  intervalMs?: number;
  minAgeMs?: number;
  runCleanup?: (minAgeMs: number) => Promise<OrphanCleanupResult>;
  onError?: (error: unknown) => void;
}

export function startOrphanAttachmentCleanupSchedule(options: OrphanCleanupScheduleOptions = {}): {
  stop: () => void;
} {
  const intervalMs = options.intervalMs ?? DEFAULT_ORPHAN_CLEANUP_INTERVAL_MS;
  const minAgeMs = options.minAgeMs ?? DEFAULT_ORPHAN_MIN_AGE_MS;
  const runCleanup = options.runCleanup ?? createOrphanCleanupRunner();
  const onError =
    options.onError ??
    ((error: unknown) => {
      console.error({ event: "orphan_attachment_cleanup_failed", error });
    });

  let running = false;
  const timer = setInterval(() => {
    if (running) return;
    running = true;
    void runCleanup(minAgeMs)
      .catch(onError)
      .finally(() => {
        running = false;
      });
  }, intervalMs);

  timer.unref?.();
  return { stop: () => clearInterval(timer) };
}
