import { mkdir, unlink } from "node:fs/promises";
import { dirname, join } from "node:path";
import { ATTACHMENT_MAX_TOTAL_BYTES, ERROR_CODES } from "@fasticket/shared";
import { env } from "../../shared/env";
import { DomainError } from "../../shared/errors";

export const ATTACHMENT_ERROR_MSG = "Please Upload File in JPG, JPEG, PNG with Size Maximum 10 Mb";

export interface SniffedImage {
  mimeType: "image/jpeg" | "image/png";
  ext: "jpg" | "png";
}

export interface ValidatedAttachment {
  originalName: string;
  mimeType: "image/jpeg" | "image/png";
  ext: "jpg" | "png";
  sizeBytes: number;
  bytes: Uint8Array;
  sha256: string;
}

export interface StoredAttachmentResult {
  storageKey: string;
  sha256: string;
  sizeBytes: number;
}

export interface AttachmentStore {
  put(
    ticketId: string,
    attachment: ValidatedAttachment,
    storageKey?: string,
  ): Promise<StoredAttachmentResult>;
  get(storageKey: string): Promise<Uint8Array | null>;
  delete(storageKey: string): Promise<void>;
}

export function allocateAttachmentStorageKey(ticketId: string, ext: "jpg" | "png"): string {
  return `${ticketId}/${crypto.randomUUID()}.${ext}`;
}

const PNG_SIGNATURE = [0x89, 0x50, 0x4e, 0x47, 0x0d, 0x0a, 0x1a, 0x0a] as const;

export function sniffImageBytes(bytes: Uint8Array): SniffedImage | null {
  if (bytes.length >= 3 && bytes[0] === 0xff && bytes[1] === 0xd8 && bytes[2] === 0xff) {
    return { mimeType: "image/jpeg", ext: "jpg" };
  }
  if (bytes.length >= PNG_SIGNATURE.length) {
    const isPng = PNG_SIGNATURE.every((expected, idx) => bytes[idx] === expected);
    if (isPng) return { mimeType: "image/png", ext: "png" };
  }
  return null;
}

function sha256Hex(bytes: Uint8Array): string {
  const hasher = new Bun.CryptoHasher("sha256");
  hasher.update(bytes);
  return hasher.digest("hex");
}

export async function validateUploadedAttachments(
  files: readonly File[],
): Promise<ValidatedAttachment[]> {
  let totalBytes = 0;
  for (const file of files) {
    totalBytes += file.size;
  }

  if (totalBytes > ATTACHMENT_MAX_TOTAL_BYTES) {
    throw new DomainError(ERROR_CODES.ATTACHMENT_TOO_LARGE, 422, ATTACHMENT_ERROR_MSG, [
      { field: "attachments", message: ATTACHMENT_ERROR_MSG },
    ]);
  }

  const validated: ValidatedAttachment[] = [];
  for (const file of files) {
    const bytes = new Uint8Array(await file.arrayBuffer());
    const sniffed = sniffImageBytes(bytes);
    if (!sniffed) {
      throw new DomainError(ERROR_CODES.ATTACHMENT_TYPE, 422, ATTACHMENT_ERROR_MSG, [
        { field: "attachments", message: ATTACHMENT_ERROR_MSG },
      ]);
    }
    validated.push({
      originalName: file.name || `upload.${sniffed.ext}`,
      mimeType: sniffed.mimeType,
      ext: sniffed.ext,
      sizeBytes: bytes.byteLength,
      bytes,
      sha256: sha256Hex(bytes),
    });
  }

  return validated;
}

export const localAttachmentStore: AttachmentStore = {
  async put(ticketId, attachment, preallocatedKey) {
    const storageKey = preallocatedKey ?? allocateAttachmentStorageKey(ticketId, attachment.ext);
    const fullPath = join(env.UPLOAD_DIR, storageKey);
    await mkdir(dirname(fullPath), { recursive: true });
    await Bun.write(fullPath, attachment.bytes);
    return {
      storageKey,
      sha256: attachment.sha256,
      sizeBytes: attachment.sizeBytes,
    };
  },

  async get(storageKey) {
    const fullPath = join(env.UPLOAD_DIR, storageKey);
    const file = Bun.file(fullPath);
    if (!(await file.exists())) return null;
    return new Uint8Array(await file.arrayBuffer());
  },

  async delete(storageKey) {
    const fullPath = join(env.UPLOAD_DIR, storageKey);
    try {
      await unlink(fullPath);
    } catch (error) {
      console.error({ event: "attachment_cleanup_failed", storageKey, error });
    }
  },
};

export function createMemoryAttachmentStore(): AttachmentStore & {
  files: Map<string, Uint8Array>;
} {
  const files = new Map<string, Uint8Array>();
  return {
    files,
    async put(ticketId, attachment, preallocatedKey) {
      const storageKey = preallocatedKey ?? allocateAttachmentStorageKey(ticketId, attachment.ext);
      files.set(storageKey, attachment.bytes);
      return {
        storageKey,
        sha256: attachment.sha256,
        sizeBytes: attachment.sizeBytes,
      };
    },
    async get(storageKey) {
      return files.get(storageKey) ?? null;
    },
    async delete(storageKey) {
      files.delete(storageKey);
    },
  };
}
