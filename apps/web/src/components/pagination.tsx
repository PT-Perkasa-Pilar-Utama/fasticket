import { For, Show } from "solid-js";
import { paginationPages } from "./pagination-pages";

function PageNumbers(props: { current: number; total: number; onPage: (page: number) => void }) {
  return (
    <For each={paginationPages(props.current, props.total)}>
      {(item) => (
        <Show
          when={typeof item === "number" ? item : undefined}
          fallback={<span aria-hidden="true">…</span>}
        >
          {(page) => (
            <button
              type="button"
              aria-label={`Page ${page()}`}
              aria-current={page() === props.current ? "page" : undefined}
              onClick={() => props.onPage(page())}
            >
              {page()}
            </button>
          )}
        </Show>
      )}
    </For>
  );
}

export function Pagination(props: {
  page: number;
  total: number;
  size: number;
  onPage: (page: number) => void;
}) {
  const pages = () => Math.max(1, Math.ceil(props.total / props.size));
  return (
    <div class="pagination">
      <span>
        Showing {props.total ? (props.page - 1) * props.size + 1 : 0}-
        {Math.min(props.page * props.size, props.total)} of {props.total} records
      </span>
      <nav aria-label="Pagination">
        <button
          type="button"
          class="secondary"
          disabled={props.page <= 1}
          onClick={() => props.onPage(props.page - 1)}
        >
          Previous
        </button>
        <PageNumbers current={props.page} total={pages()} onPage={props.onPage} />
        <button
          type="button"
          class="secondary"
          disabled={props.page >= pages()}
          onClick={() => props.onPage(props.page + 1)}
        >
          next
        </button>
      </nav>
    </div>
  );
}
