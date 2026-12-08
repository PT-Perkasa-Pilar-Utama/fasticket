import { For, Show } from "solid-js";
import { Confirm } from "../../components/feedback";
import { Icon } from "../../components/icon";
import { Actions, Field, Notice, Pagination } from "../../components/ui";
import { message } from "../../lib/client";
import type { Project } from "./api";
import { ProjectForm } from "./form";
import type { ProjectsModel } from "./state";

type Props = { model: ProjectsModel };
const date = (v: string | null) =>
  v ? new Date(`${v}T00:00:00`).toLocaleDateString("en-GB") : "-";
export function ProjectFilters(props: Props) {
  const m = props.model;
  return (
    <form
      class="filters"
      onSubmit={(e) => {
        e.preventDefault();
        m.apply();
      }}
    >
      <Field label="Search">
        <input
          placeholder="Search keywords"
          value={m.q()}
          onInput={(e) => m.setQ(e.currentTarget.value)}
        />
      </Field>
      <button class="primary" type="submit">
        <Icon name="filter" />
        Apply Filter
      </button>
    </form>
  );
}
function ProjectRow(props: Props & { project: Project }) {
  const m = props.model;
  return (
    <tr>
      <td class="record-id">{props.project.id}</td>
      <td>{props.project.name}</td>
      <td>{date(props.project.startDate)}</td>
      <td>{date(props.project.endDate)}</td>
      <td>
        <Actions
          disableEdit={!m.can("update")}
          disableDelete={!m.can("delete")}
          onEdit={() => m.edit(props.project)}
          onDelete={() => m.confirm(props.project)}
        />
      </td>
    </tr>
  );
}
function ProjectTable(props: Props) {
  const m = props.model;
  return (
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
          <For each={m.rows().slice((m.page() - 1) * 7, m.page() * 7)}>
            {(p) => <ProjectRow model={m} project={p} />}
          </For>
        </tbody>
      </table>
      <Show when={!m.rows().length}>
        <p class="empty">Tidak ada data untuk ditampilkan.</p>
      </Show>
    </div>
  );
}
export function ProjectResults(props: Props) {
  const m = props.model;
  return (
    <Show when={!m.data.isPending} fallback={<p role="status">Memuat project...</p>}>
      <Show
        when={!m.data.isError}
        fallback={
          <>
            <Notice text={message(m.data.error)} error />
            <button type="button" onClick={() => void m.data.refetch()}>
              Coba lagi
            </button>
          </>
        }
      >
        <ProjectTable model={m} />
        <Pagination page={m.page()} total={m.rows().length} size={7} onPage={m.setPage} />
      </Show>
    </Show>
  );
}
export function ProjectDialogs(props: Props) {
  const m = props.model;
  return (
    <>
      <Show when={m.form()}>
        {(s) => (
          <ProjectForm
            project={s().project}
            onClose={() => m.setForm(undefined)}
            onSaved={m.saved}
          />
        )}
      </Show>
      <Show when={m.deleting()}>
        <Confirm
          kind="Project"
          name={m.deleting()?.name}
          busy={m.busy()}
          error={m.error()}
          onClose={() => m.setDeleting(undefined)}
          onConfirm={() => void m.remove()}
        />
      </Show>
    </>
  );
}
