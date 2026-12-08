import { createQuery, useQueryClient } from "@tanstack/solid-query";
import { createMemo, createSignal, For, Show } from "solid-js";
import { Confirm, Toast } from "../../components/feedback";
import { Icon } from "../../components/icon";
import { Actions, Field, Notice, PageHeading, Pagination } from "../../components/ui";
import { message } from "../../lib/client";
import { getSession } from "../../lib/session";
import { deleteProject, listProjects, type Project } from "./api";
import { ProjectForm } from "./form";
import "./projects.css";

function Projects() {
  const cache = useQueryClient();
  const data = createQuery(() => ({ queryKey: ["projects"], queryFn: listProjects }));
  const actor = createQuery(() => ({ queryKey: ["session"], queryFn: getSession }));
  const [form, setForm] = createSignal<{ project?: Project }>();
  const [deleting, setDeleting] = createSignal<Project>();
  const [notice, setNotice] = createSignal("");
  const [error, setError] = createSignal("");
  const [busy, setBusy] = createSignal(false);
  const [q, setQ] = createSignal("");
  const [filter, setFilter] = createSignal("");
  const [page, setPage] = createSignal(1);
  const rows = createMemo(() =>
    (data.data ?? []).filter((p) => p.name.toLowerCase().includes(filter().toLowerCase())),
  );
  const can = (action: string) => actor.data?.permissions.includes(`project.${action}`);
  async function remove() {
    const project = deleting();
    if (!project) return;
    setBusy(true);
    try {
      await deleteProject(project.id);
      setDeleting(undefined);
      setNotice("Project was Deleted");
      await cache.invalidateQueries({ queryKey: ["projects"] });
    } catch (e) {
      setError(message(e));
    } finally {
      setBusy(false);
    }
  }
  const date = (value: string | null) =>
    value ? new Date(`${value}T00:00:00`).toLocaleDateString("en-GB") : "-";
  return (
    <>
      <PageHeading
        title="All Project"
        subtitle="Administer projects to support effective planning and coordination."
        action="Add Project"
        canCreate={can("create")}
        onAction={() => {
          setNotice("");
          setForm({});
        }}
      />
      <Toast text={notice()} onDismiss={() => setNotice("")} />
      <form
        class="filters"
        onSubmit={(e) => {
          e.preventDefault();
          setFilter(q());
          setPage(1);
        }}
      >
        <Field label="Search">
          <input
            placeholder="Search keywords"
            value={q()}
            onInput={(e) => setQ(e.currentTarget.value)}
          />
        </Field>
        <button class="primary" type="submit">
          <Icon name="filter" />
          Apply Filter
        </button>
      </form>
      <Show when={!data.isPending} fallback={<p role="status">Memuat project...</p>}>
        <Show
          when={!data.isError}
          fallback={
            <>
              <Notice text={message(data.error)} error />
              <button type="button" onClick={() => void data.refetch()}>
                Coba lagi
              </button>
            </>
          }
        >
          <div class="table-wrap project-table">
            <table>
              <colgroup>
                <col />
                <col />
                <col />
                <col />
                <col class="project-actions-column" />
              </colgroup>
              <thead>
                <tr>
                  <For each={["ID", "Project Name", "Start Date", "End Date", "Actions"]}>
                    {(h) => <th>{h}</th>}
                  </For>
                </tr>
              </thead>
              <tbody>
                <For each={rows().slice((page() - 1) * 7, page() * 7)}>
                  {(project) => (
                    <tr>
                      <td class="record-id">{project.id}</td>
                      <td>{project.name}</td>
                      <td>{date(project.startDate)}</td>
                      <td>{date(project.endDate)}</td>
                      <td>
                        <Actions
                          disableEdit={!can("update")}
                          disableDelete={!can("delete")}
                          onEdit={() => {
                            setNotice("");
                            setForm({ project });
                          }}
                          onDelete={() => {
                            setError("");
                            setNotice("");
                            setDeleting(project);
                          }}
                        />
                      </td>
                    </tr>
                  )}
                </For>
              </tbody>
            </table>
            <Show when={!rows().length}>
              <p class="empty">Tidak ada data untuk ditampilkan.</p>
            </Show>
          </div>
          <Pagination page={page()} total={rows().length} size={7} onPage={setPage} />
        </Show>
      </Show>
      <Show when={form()}>
        {(state) => (
          <ProjectForm
            project={state().project}
            onClose={() => setForm(undefined)}
            onSaved={(text) => {
              setForm(undefined);
              setNotice(text);
              void cache.invalidateQueries({ queryKey: ["projects"] });
              void cache.invalidateQueries({ queryKey: ["project-options"] });
            }}
          />
        )}
      </Show>
      <Show when={deleting()}>
        <Confirm
          kind="Project"
          name={deleting()?.name}
          busy={busy()}
          error={error()}
          onClose={() => setDeleting(undefined)}
          onConfirm={() => void remove()}
        />
      </Show>
    </>
  );
}
export default { path: "/projects", component: Projects };
