import type { TicketPriority, TicketStatus } from "@fasticket/shared";
import { contractClient, type Endpoint, unwrap } from "../../lib/client";
export interface Attachment {
  id: string;
  originalName: string;
  mimeType: string;
  sizeBytes: number;
}
export interface TicketDetail {
  id: string;
  code: string;
  title: string;
  description: string;
  status: TicketStatus;
  priority: TicketPriority;
  category: { id: string; name: string };
  project: { id: string; name: string } | null;
  destinationDivision: { id: string; name: string };
  createdBy: { id: string; name: string; username: string };
  assignee: { id: string; name: string; username: string } | null;
  createdAt: string;
  updatedAt: string;
  attachmentCount: number;
  commentCount: number;
  attachments?: Attachment[];
  pending?: { estimate: number; range: string; reason: string; pendingAt: string } | null;
}
type Routes = {
  api: {
    v1: {
      tickets: {
        ":id": {
          get: Endpoint<unknown, { data: TicketDetail }>;
          acknowledge: { post: Endpoint<unknown, { data: TicketDetail }> };
        };
      };
      attachments: { ":id": { get: Endpoint<unknown, Blob> } };
    };
  };
};
const api = contractClient<Routes>().api.v1;
const files = contractClient<Routes>(undefined, async (response) => {
  if (response.ok && response.headers.get("content-type")?.startsWith("image/"))
    return response.blob();
}).api.v1.attachments;
export async function getDetail(id: string): Promise<TicketDetail> {
  const result = unwrap(await api.tickets({ id }).get());
  if (!result) throw new Error("Tiket tidak tersedia.");
  return result.data;
}
export async function acknowledge(id: string): Promise<TicketDetail> {
  const result = unwrap(await api.tickets({ id }).acknowledge.post());
  if (!result) throw new Error("Tiket tidak tersedia.");
  return result.data;
}
export async function getAttachment(id: string): Promise<Blob> {
  const value = unwrap(await files({ id }).get());
  if (!(value instanceof Blob)) throw new Error("Lampiran tidak tersedia.");
  return value;
}
