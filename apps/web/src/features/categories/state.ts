import { createQuery, useQueryClient } from "@tanstack/solid-query";
import { createMemo, createSignal } from "solid-js";
import { message } from "../../lib/client";
import { getSession } from "../../lib/session";
import { type Category, deleteCategory, listCategories } from "./api";
import { CATEGORY_PAGE_SIZE, filterCategories, pageRows } from "./rules";

async function removeCategory(
  category: Category | undefined,
  c: { busy: (value: boolean) => void; error: (text: string) => void; done: () => void },
) {
  if (!category) return;
  c.busy(true);
  try {
    await deleteCategory(category.id);
    c.done();
  } catch (e) {
    c.error(message(e));
  } finally {
    c.busy(false);
  }
}
function useCategoryDialogs() {
  const cache = useQueryClient();
  const [form, setForm] = createSignal<{ category?: Category }>();
  const [deleting, setDeleting] = createSignal<Category>();
  const [notice, setNotice] = createSignal("");
  const [error, setError] = createSignal("");
  const [busy, setBusy] = createSignal(false);
  const saved = (text: string) => {
    setForm(undefined);
    setNotice(text);
    void cache.invalidateQueries({ queryKey: ["category-management"] });
    void cache.invalidateQueries({ queryKey: ["categories"] });
    void cache.invalidateQueries({ queryKey: ["category-options"] });
  };
  const remove = () =>
    removeCategory(deleting(), {
      busy: setBusy,
      error: setError,
      done: () => {
        setDeleting(undefined);
        saved("Category was Deleted");
      },
    });
  const edit = (c: Category) => {
    setNotice("");
    setForm({ category: c });
  };
  const confirm = (c: Category) => {
    setError("");
    setNotice("");
    setDeleting(c);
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
export function useCategories() {
  const data = createQuery(() => ({ queryKey: ["category-management"], queryFn: listCategories }));
  const actor = createQuery(() => ({ queryKey: ["session"], queryFn: getSession }));
  const dialogs = useCategoryDialogs();
  const [q, setQ] = createSignal("");
  const [requested, setRequested] = createSignal(1);
  const rows = createMemo(() => filterCategories(data.data ?? [], q()));
  const lastPage = createMemo(() => Math.max(1, Math.ceil(rows().length / CATEGORY_PAGE_SIZE)));
  const page = createMemo(() => Math.min(requested(), lastPage()));
  const visible = createMemo(() => pageRows(rows(), page()));
  const can = (action: string) => actor.data?.permissions.includes(`category.${action}`);
  return {
    ...dialogs,
    data,
    q,
    page,
    setPage: setRequested,
    rows,
    visible,
    can,
    search: (value: string) => {
      setQ(value);
      setRequested(1);
    },
  };
}
export type CategoriesModel = ReturnType<typeof useCategories>;
