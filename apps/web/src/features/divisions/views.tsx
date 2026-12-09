import { For, Show } from "solid-js";
import { Confirm } from "../../components/feedback";
import { Icon } from "../../components/icon";
import { Actions, Field, Notice, Pagination } from "../../components/ui";
import { message } from "../../lib/client";
import type { Division } from "./api";
import { DivisionForm } from "./form";
import { DIVISION_PAGE_SIZE } from "./rules";
import type { DivisionsModel } from "./state";

type Props = { model: DivisionsModel };
export function DivisionFilters(props: Props) {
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
function DivisionRow(props: Props & { division: Division }) {
  const m = props.model;
  return (
    <tr>
      <td class="record-id">{props.division.id}</td>
      <td>{props.division.name}</td>
      <td>
        <Actions
          disableEdit={!m.can("update")}
          disableDelete={!m.can("delete")}
          onEdit={() => m.edit(props.division)}
          onDelete={() => m.confirm(props.division)}
        />
      </td>
    </tr>
  );
}
function DivisionTable(props: Props) {
  const m = props.model;
  return (
    <div class="table-wrap division-table">
      <table>
        <thead>
          <tr>
            <For each={["ID", "Division Name", "Actions"]}>{(h) => <th>{h}</th>}</For>
          </tr>
        </thead>
        <tbody>
          <For each={m.visible()}>{(d) => <DivisionRow model={m} division={d} />}</For>
        </tbody>
      </table>
      <Show when={!m.rows().length}>
        <p class="empty">Tidak ada data untuk ditampilkan.</p>
      </Show>
    </div>
  );
}
export function DivisionResults(props: Props) {
  const m = props.model;
  return (
    <Show when={!m.data.isPending} fallback={<p role="status">Memuat divisi...</p>}>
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
        <DivisionTable model={m} />
        <Pagination
          page={m.page()}
          total={m.rows().length}
          size={DIVISION_PAGE_SIZE}
          onPage={m.setPage}
        />
      </Show>
    </Show>
  );
}
export function DivisionDialogs(props: Props) {
  const m = props.model;
  return (
    <>
      <Show when={m.form()}>
        {(s) => (
          <DivisionForm
            division={s().division}
            onClose={() => m.setForm(undefined)}
            onSaved={m.saved}
          />
        )}
      </Show>
      <Show when={m.deleting()}>
        <Confirm
          kind="Division"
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
