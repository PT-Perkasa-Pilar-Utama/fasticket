import { QueryClient } from "@tanstack/solid-query";
import { createSignal } from "solid-js";

export const queryClient = new QueryClient();
const [sessionEnded, setSessionEnded] = createSignal(false);

export { sessionEnded };

const SESSION_NOTICE_KEY = "fasticket-session-notice";

export function takeSessionNotice(): string {
  const notice = sessionStorage.getItem(SESSION_NOTICE_KEY);
  sessionStorage.removeItem(SESSION_NOTICE_KEY);
  return notice === "Role was Updated" ? notice : "";
}

export async function endSession(notice?: "Role was Updated"): Promise<void> {
  if (notice) sessionStorage.setItem(SESSION_NOTICE_KEY, notice);
  setSessionEnded(true);
  await queryClient.cancelQueries();
  queryClient.clear();
  window.location.replace("/login");
}
