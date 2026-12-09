import { createQuery, useQueryClient } from "@tanstack/solid-query";
import { createMemo, createSignal } from "solid-js";
import { message } from "../../lib/client";
import { getSession } from "../../lib/session";
import { type Division, deleteDivision, listDivisions } from "./api";
import { DIVISION_PAGE_SIZE, filterDivisions, pageRows } from "./rules";

async function removeDivision(
  division: Division | undefined,
  c: { busy: (value: boolean) => void; error: (text: string) => void; done: () => void },
) {
  if (!division) return;
  c.busy(true);
  try {
    await deleteDivision(division.id);
    c.done();
  } catch (e) {
    c.error(message(e));
  } finally {
    c.busy(false);
  }
}
function useDivisionDialogs() {
  const cache = useQueryClient();
  const [form, setForm] = createSignal<{ division?: Division }>();
  const [deleting, setDeleting] = createSignal<Division>();
  const [notice, setNotice] = createSignal("");
  const [error, setError] = createSignal("");
  const [busy, setBusy] = createSignal(false);
  const saved = (text: string) => {
    setForm(undefined);
    setNotice(text);
    void cache.invalidateQueries({ queryKey: ["divisions"] });
    void cache.invalidateQueries({ queryKey: ["division-options"] });
  };
  const remove = () =>
    removeDivision(deleting(), {
      busy: setBusy,
      error: setError,
      done: () => {
        setDeleting(undefined);
        saved("Division was Deleted");
      },
    });
  const edit = (d: Division) => {
    setNotice("");
    setForm({ division: d });
  };
  const confirm = (d: Division) => {
    setError("");
    setNotice("");
    setDeleting(d);
  };

  return {
    form,
    setForm,
    deleting,
    setDeleting,
    notice,
    setNotice,
    error,
    busy,
    saved,
    remove,
    edit,
    confirm,
  };
}
export function useDivisions() {
  const data = createQuery(() => ({ queryKey: ["divisions"], queryFn: listDivisions }));
  const actor = createQuery(() => ({ queryKey: ["session"], queryFn: getSession }));
  const dialogs = useDivisionDialogs();
  const [q, setQ] = createSignal("");
  const [filter, setFilter] = createSignal("");
  const [requested, setRequested] = createSignal(1);
  const rows = createMemo(() => filterDivisions(data.data ?? [], filter()));
  const lastPage = createMemo(() => Math.max(1, Math.ceil(rows().length / DIVISION_PAGE_SIZE)));
  const page = createMemo(() => Math.min(requested(), lastPage()));
  const visible = createMemo(() => pageRows(rows(), page()));
  const can = (action: string) => actor.data?.permissions.includes(`division.${action}`);
  return {
    ...dialogs,
    data,
    q,
    setQ,
    page,
    setPage: setRequested,
    rows,
    visible,
    can,
    apply: () => {
      setFilter(q());
      setRequested(1);
    },
  };
}
export type DivisionsModel = ReturnType<typeof useDivisions>;
