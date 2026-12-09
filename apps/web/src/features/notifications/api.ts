import { contractClient, type Endpoint, unwrap } from "../../lib/client";
import type { Collection } from "../../lib/resources";
export interface Notification {
  id: string;
  type: string;
  title: string;
  body: string | null;
  ticketId: string | null;
  ticketCode: string | null;
  readAt: string | null;
  createdAt: string;
}
type Routes = {
  api: {
    v1: {
      notifications: {
        get: Endpoint<unknown, Collection<Notification>>;
        "unread-count": { get: Endpoint<unknown, { data: { count: number } }> };
        "read-all": { post: Endpoint<unknown, { data: { updated: number } }> };
        ":id": { read: { post: Endpoint<unknown, { data: Notification }> } };
      };
    };
  };
};
const api = contractClient<Routes>().api.v1.notifications;
export async function getNotifications(page: number): Promise<Collection<Notification>> {
  const result = unwrap(await api.get({ query: { page, pageSize: 20 } }));
  if (!result) throw new Error("Notifikasi tidak tersedia.");
  return result;
}
export async function unreadCount(): Promise<number> {
  const result = unwrap(await api["unread-count"].get());
  if (!result) throw new Error("Notifikasi tidak tersedia.");
  return result.data.count;
}
export async function readAll(): Promise<void> {
  unwrap(await api["read-all"].post());
}
export async function readOne(id: string): Promise<void> {
  unwrap(await api({ id }).read.post());
}
