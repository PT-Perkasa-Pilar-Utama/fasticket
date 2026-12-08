import { QueryClient } from "@tanstack/solid-query";
import { createSignal } from "solid-js";

export const queryClient = new QueryClient();
const [sessionEnded, setSessionEnded] = createSignal(false);

export { sessionEnded };

export async function endSession(): Promise<void> {
  setSessionEnded(true);
  await queryClient.cancelQueries();
  queryClient.clear();
  window.location.replace("/login");
}
