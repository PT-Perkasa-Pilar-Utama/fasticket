import { For, Show } from "solid-js";
import { Confirm } from "../../components/feedback";
import { Actions, Field, Notice, Pagination } from "../../components/ui";
import { message } from "../../lib/client";
import type { Category } from "./api";
import { CategoryForm } from "./form";
import { CATEGORY_PAGE_SIZE, rowNumber } from "./rules";
import type { CategoriesModel } from "./state";

type Props = { model: CategoriesModel };
export function CategoryFilters(props: Props) {
  const m = props.model;
  return (
    <form class="filters" onSubmit={(e) => e.preventDefault()}>
      <Field label="Search">
        <input
          placeholder="Search keywords"
          value={m.q()}
          onInput={(e) => m.search(e.currentTarget.value)}
        />
      </Field>
    </form>
  );
}
function CategoryRow(props: Props & { category: Category; no: number }) {
  const m = props.model;
  return (
    <tr>
      <td>{props.no}</td>
      <td>{props.category.name}</td>
      <td>
        <Actions
          disableEdit={!m.can("update")}
          disableDelete={!m.can("delete")}
          onEdit={() => m.edit(props.category)}
          onDelete={() => m.confirm(props.category)}
        />
      </td>
    </tr>
  );
}
function CategoryTable(props: Props) {
  const m = props.model;
  return (
    <div class="table-wrap category-table">
      <table>
        <colgroup>
          <col class="category-no-column" />
          <col />
          <col class="category-actions-column" />
        </colgroup>
        <thead>
          <tr>
            <For each={["No", "Category Name", "Actions"]}>{(h) => <th>{h}</th>}</For>
          </tr>
        </thead>
        <tbody>
          <For each={m.visible()}>
            {(c, i) => <CategoryRow model={m} category={c} no={rowNumber(m.page(), i())} />}
          </For>
        </tbody>
      </table>
      <Show when={!m.rows().length}>
        <p class="empty">Tidak ada data untuk ditampilkan.</p>
      </Show>
    </div>
  );
}
export function CategoryResults(props: Props) {
  const m = props.model;
  return (
    <Show when={!m.data.isPending} fallback={<p role="status">Memuat kategori...</p>}>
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
        <CategoryTable model={m} />
        <Pagination
          page={m.page()}
          total={m.rows().length}
          size={CATEGORY_PAGE_SIZE}
          onPage={m.setPage}
        />
      </Show>
    </Show>
  );
}
export function CategoryDialogs(props: Props) {
  const m = props.model;
  return (
    <>
      <Show when={m.form()}>
        {(s) => (
          <CategoryForm
            category={s().category}
            onClose={() => m.setForm(undefined)}
            onSaved={m.saved}
          />
        )}
      </Show>
      <Show when={m.deleting()}>
        <Confirm
          kind="Category"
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
