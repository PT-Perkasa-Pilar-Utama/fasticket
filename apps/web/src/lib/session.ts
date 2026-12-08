import { contractClient, type Endpoint } from "./client";
import { endSession } from "./query-client";
export interface Actor {
  id: string;
  username: string;
  name: string;
  role: { id: string; name: string };
  division: { id: string; name: string };
  permissions: string[];
}
type Routes = {
  api: {
    v1: {
      auth: {
        me: { get: Endpoint<unknown, { data: Actor }> };
        logout: { post: Endpoint<unknown, undefined> };
      };
    };
  };
};
const session = contractClient<Routes>().api.v1.auth;
export async function getSession(): Promise<Actor> {
  const result = await session.me.get();
  if (result.error || !result.data) throw new Error("Sesi tidak tersedia. Silakan login.");
  return result.data.data;
}
export async function logout(): Promise<void> {
  const result = await session.logout.post();
  if (result.error) throw new Error("Logout gagal. Silakan coba lagi.");
  await endSession();
}
