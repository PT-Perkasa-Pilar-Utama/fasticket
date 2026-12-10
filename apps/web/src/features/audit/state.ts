import { createQuery } from "@tanstack/solid-query";
import { createSignal } from "solid-js";
import { getSession } from "../../lib/session";
import { type AuditRow, listActors, listAudit } from "./api";
import {
  type AuditFilters,
  canViewAudit,
  EMPTY_FILTERS,
  filterAndSortRows,
  resolveActorId,
} from "./rules";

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

  const appliedActorId = () => resolveActorId(applied().q, actors.data);

  const rows = createQuery(() => ({
    queryKey: ["audit", page(), applied(), appliedActorId() ?? ""],
    queryFn: () => listAudit(page(), applied(), appliedActorId()),
    enabled: allowed(),
    retry: false,
  }));

  const visibleRows = () => filterAndSortRows(rows.data?.data ?? [], applied(), appliedActorId());

  function apply() {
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
    visibleRows,
    actors,
    page,
    setPage,
    apply,
    selectedRow,
    setSelectedRow,
  };
}

export type AuditModel = ReturnType<typeof useAudit>;
