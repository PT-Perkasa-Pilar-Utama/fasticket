import { contractClient, type Endpoint, unwrap } from "../../lib/client";
import { type Collection, collectPages, type Option } from "../../lib/resources";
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
  username?: string;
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
const users = contractClient<unknown>().api.v1.users;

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
  const rows = await collectPages(async (page) =>
    unwrap(await users.get({ query: { page, pageSize: 100 } })),
  );
  return rows
    .map((user) => ({
      id: user.id,
      name: user.name,
      username: "username" in user && typeof user.username === "string" ? user.username : undefined,
    }))
    .sort((left, right) =>
      (left.username ?? left.name).localeCompare(right.username ?? right.name),
    );
}
