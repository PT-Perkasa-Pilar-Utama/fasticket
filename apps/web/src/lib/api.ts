import { treaty } from "@elysiajs/eden";
import type { App } from "@fasticket/api";

const baseUrl = import.meta.env.VITE_API_URL ?? "http://localhost:3000";

/**
 * Typed API client. Components never call fetch directly; they use this client
 * or a TanStack Query wrapper around it.
 */
export const api = treaty<App>(baseUrl);
