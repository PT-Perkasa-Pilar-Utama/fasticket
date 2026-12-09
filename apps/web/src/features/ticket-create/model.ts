import type { Input } from "./api";
import { validateAttachments } from "./attachments";
export async function ticketErrors(value: Input, files: File[]): Promise<Record<string, string>> {
  const errors: Record<string, string> = {};
  const labels = {
    title: "Title",
    description: "Description",
    categoryId: "Category",
    destinationDivisionId: "Destination Division",
  };
  for (const key of ["title", "description", "categoryId", "destinationDivisionId"] as const)
    if (!value[key].trim()) errors[key] = `${labels[key]} is Required`;
  const attachment = await validateAttachments(files);
  if (attachment) errors.attachments = attachment;
  return errors;
}
