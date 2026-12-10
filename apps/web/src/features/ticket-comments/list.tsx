import { For, Show } from "solid-js";
import { Notice } from "../../components/ui";
import { message } from "../../lib/client";
import { CommentCard } from "./card";
import type { CommentsModel } from "./state";

function EmptyComments() {
  return (
    <div class="comment-empty">
      <svg
        width="24"
        height="28"
        viewBox="0 0 24 28"
        fill="none"
        stroke="currentColor"
        aria-hidden="true"
      >
        <path d="M4 1h10l6 6v20H4z M14 1v7h6" />
      </svg>
      <p>No comment.</p>
    </div>
  );
}
export function CommentList(props: { model: CommentsModel }) {
  const m = props.model;
  return (
    <div class="detail-comment-list" aria-busy={m.list.isFetching}>
      <Show when={!m.list.isPending} fallback={<p role="status">Memuat komentar...</p>}>
        <Show
          when={!m.list.isError}
          fallback={
            <>
              <Notice text={message(m.list.error)} error />
              <button type="button" class="secondary" onClick={() => void m.list.refetch()}>
                Coba lagi
              </button>
            </>
          }
        >
          <Show when={m.list.data?.data.length} fallback={<EmptyComments />}>
            <ol class="comment-list">
              <For each={m.list.data?.data}>{(comment) => <CommentCard comment={comment} />}</For>
            </ol>
          </Show>
        </Show>
      </Show>
    </div>
  );
}
