import { Show } from "solid-js";
import type { CommentsModel } from "./state";

function CommentInput(props: { model: CommentsModel }) {
  const m = props.model;
  return (
    <m.form.Field name="body">
      {(field) => (
        <>
          <label class="sr-only" for="comment-body">
            Comment
          </label>
          <textarea
            id="comment-body"
            rows="1"
            maxLength={5000}
            placeholder="Write a comment..."
            value={field().state.value}
            disabled={m.mutation.isPending}
            onInput={(event) => {
              field().handleChange(event.currentTarget.value);
              m.setValidation("");
            }}
          />
        </>
      )}
    </m.form.Field>
  );
}
export function CommentCompose(props: { model: CommentsModel }) {
  const m = props.model;
  return (
    <Show when={m.canWrite()}>
      <form
        class="detail-comment-compose"
        onSubmit={(event) => {
          event.preventDefault();
          void m.form.handleSubmit();
        }}
      >
        <CommentInput model={m} />
        <button
          type="submit"
          class="icon-button"
          aria-label="Submit comment"
          disabled={m.mutation.isPending}
        >
          <svg
            width="18"
            height="18"
            viewBox="0 0 24 24"
            fill="none"
            stroke="currentColor"
            stroke-width="1.3"
            aria-hidden="true"
          >
            <path d="m3 3 19 9-19 9 4-9-4-9 M7 12h15" />
          </svg>
        </button>
      </form>
    </Show>
  );
}
