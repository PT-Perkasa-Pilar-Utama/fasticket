import { contractClient, type Endpoint, unwrap } from "../../lib/client";
import { type Collection, collectPages, type Option } from "../../lib/resources";
import { listUsers } from "../users/api";
import { type AuditFilters, auditQuery } from "./rules";

export interface AuditRow {
  id: string;
  actor: { id: string; name: string; username: string } | null;
  action: string;
  entityType: string;
  entityId: string | null;
  metadata: Record<string, unknown> | null;
  ipAddress: string | null;
  userAgent: string | null;
  createdAt: string;
}

export type AuditPage = Required<Collection<AuditRow>>;

export interface ActorOption extends Option {
  username: string;
}

type Routes = {
  api: {
    v1: {
      audit: {
        get: Endpoint<unknown, Collection<AuditRow>, Record<string, string | number | undefined>>;
      };
    };
  };
};

const audit = contractClient<Routes>().api.v1.audit;

export async function listAudit(
  page: number,
  filters: AuditFilters,
  actorId?: string,
): Promise<AuditPage> {
  const result = unwrap(await audit.get({ query: auditQuery(page, filters, actorId) }));
  if (!result?.meta) throw new Error("Data audit tidak tersedia.");
  return { data: result.data, meta: result.meta };
}

export async function listActors(): Promise<ActorOption[]> {
  const rows = await collectPages((page) => listUsers({ page, pageSize: 100 }));
  return rows
    .map(({ id, name, username }) => ({ id, name, username }))
    .sort((left, right) => left.username.localeCompare(right.username));
}
