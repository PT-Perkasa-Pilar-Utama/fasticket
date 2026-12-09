import { ATTACHMENT_MAX_TOTAL_BYTES, ATTACHMENT_MIME_TYPES } from "@fasticket/shared";
export const attachmentError = "Please Upload File in JPG, JPEG, PNG with Size Maximum 10 Mb";
function validHeader(bytes: Uint8Array, mime: string): boolean {
  if (mime === "image/png")
    return [137, 80, 78, 71, 13, 10, 26, 10].every((value, index) => bytes[index] === value);
  return [255, 216, 255].every((value, index) => bytes[index] === value);
}
export async function validateAttachments(files: File[]): Promise<string | undefined> {
  if (files.reduce((sum, file) => sum + file.size, 0) > ATTACHMENT_MAX_TOTAL_BYTES)
    return attachmentError;
  for (const file of files) {
    if (
      !ATTACHMENT_MIME_TYPES.some((type) => type === file.type) ||
      !/\.(jpe?g|png)$/i.test(file.name)
    )
      return attachmentError;
    const bytes = new Uint8Array(await file.slice(0, 8).arrayBuffer());
    if (!validHeader(bytes, file.type)) return attachmentError;
  }
  return undefined;
}
