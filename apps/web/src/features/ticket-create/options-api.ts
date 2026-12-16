import { ERROR_CODES } from "@fasticket/shared";
import { contractClient, type Endpoint, unwrap } from "../../lib/client";
import { type Collection, collectPages, type Option } from "../../lib/resources";
import { RequestError } from "../../lib/response-errors";

export type TicketOptionKind = "categories" | "divisions" | "projects";
type Routes = {
  api: {
    v1: {
      "ticket-options": Record<TicketOptionKind, { get: Endpoint<unknown, Collection<Option>> }>;
    };
  };
};
const options = contractClient<Routes>().api.v1["ticket-options"];

export function getTicketOptions(kind: TicketOptionKind): Promise<Option[]> {
  return collectPages(async (page) =>
    unwrap(await options[kind].get({ query: { page, pageSize: 100 } })),
  );
}

export function ticketOptionsError(error: unknown, kind: TicketOptionKind): string {
  const label = { categories: "kategori", divisions: "divisi tujuan", projects: "project" }[kind];
  if (error instanceof RequestError && error.code === ERROR_CODES.FORBIDDEN)
    return `Akses daftar ${label} tiket ditolak.`;
  return `Daftar ${label} tiket gagal dimuat. Silakan coba lagi.`;
}
