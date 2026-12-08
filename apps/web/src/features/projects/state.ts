import { createQuery, useQueryClient } from "@tanstack/solid-query";
import { createMemo, createSignal } from "solid-js";
import { message } from "../../lib/client";
import { getSession } from "../../lib/session";
import { deleteProject, listProjects, type Project } from "./api";

async function removeProject(
  project: Project | undefined,
  c: { busy: (value: boolean) => void; error: (text: string) => void; done: () => void },
) {
  if (!project) return;
  c.busy(true);
  try {
    await deleteProject(project.id);
    c.done();
  } catch (e) {
    c.error(message(e));
  } finally {
    c.busy(false);
  }
}
function useProjectDialogs() {
  const cache = useQueryClient();
  const [form, setForm] = createSignal<{ project?: Project }>();
  const [deleting, setDeleting] = createSignal<Project>();
  const [notice, setNotice] = createSignal("");
  const [error, setError] = createSignal("");
  const [busy, setBusy] = createSignal(false);
  const saved = (text: string) => {
    setForm(undefined);
    setNotice(text);
    void cache.invalidateQueries({ queryKey: ["projects"] });
    void cache.invalidateQueries({ queryKey: ["project-options"] });
  };
  const remove = () =>
    removeProject(deleting(), {
      busy: setBusy,
      error: setError,
      done: () => {
        setDeleting(undefined);
        saved("Project was Deleted");
      },
    });
  const edit = (p: Project) => {
    setNotice("");
    setForm({ project: p });
  };
  const confirm = (p: Project) => {
    setError("");
    setNotice("");
    setDeleting(p);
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
export function useProjects() {
  const data = createQuery(() => ({ queryKey: ["projects"], queryFn: listProjects }));
  const actor = createQuery(() => ({ queryKey: ["session"], queryFn: getSession }));
  const dialogs = useProjectDialogs();
  const [q, setQ] = createSignal("");
  const [filter, setFilter] = createSignal("");
  const [page, setPage] = createSignal(1);
  const rows = createMemo(() =>
    (data.data ?? []).filter((p) => p.name.toLowerCase().includes(filter().toLowerCase())),
  );
  const can = (action: string) => actor.data?.permissions.includes(`project.${action}`);
  return {
    ...dialogs,
    data,
    q,
    setQ,
    page,
    setPage,
    rows,
    can,
    apply: () => {
      setFilter(q());
      setPage(1);
    },
  };
}
export type ProjectsModel = ReturnType<typeof useProjects>;
