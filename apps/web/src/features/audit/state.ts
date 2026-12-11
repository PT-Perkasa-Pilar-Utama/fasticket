import { createQuery } from "@tanstack/solid-query";
import { createSignal } from "solid-js";
import { getSession } from "../../lib/session";
import { type AuditRow, listActors, listAudit } from "./api";
import { type AuditFilters, canViewAudit, EMPTY_FILTERS, searchActor } from "./rules";

export function useAudit() {
  const session = createQuery(() => ({ queryKey: ["session"], queryFn: getSession }));
  const allowed = () => canViewAudit(session.data);
  const [draft, setDraft] = createSignal<AuditFilters>(EMPTY_FILTERS);
  const [applied, setApplied] = createSignal<AuditFilters>(EMPTY_FILTERS);
  const [page, setPage] = createSignal(1);
  const [selectedRow, setSelectedRow] = createSignal<AuditRow | null>(null);

  const actors = createQuery(() => ({
    queryKey: ["audit-actors"],
    queryFn: listActors,
    enabled: allowed(),
    retry: false,
  }));

  const search = () => searchActor(applied().q, actors.data);
  const actorId = () => {
    const found = search();
    return found.kind === "actor" ? found.actorId : undefined;
  };

  const rows = createQuery(() => ({
    queryKey: ["audit", page(), applied(), actorId() ?? ""],
    queryFn: () => listAudit(page(), applied(), actorId()),
    enabled: allowed() && (search().kind === "all" || search().kind === "actor"),
    retry: false,
  }));

  function apply() {
    if (actors.isError) void actors.refetch();
    setApplied(draft());
    setPage(1);
  }

  function change<K extends keyof AuditFilters>(field: K, value: AuditFilters[K]) {
    setDraft({ ...draft(), [field]: value });
  }

  return {
    session,
    allowed,
    draft,
    change,
    rows,
    search,
    actors,
    page,
    setPage,
    apply,
    selectedRow,
    setSelectedRow,
  };
}

export type AuditModel = ReturnType<typeof useAudit>;
