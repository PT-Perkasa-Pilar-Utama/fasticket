import { Show } from "solid-js";
import { Notice, Pagination } from "../../components/ui";
import { message } from "../../lib/client";
import type { TicketDetail } from "../ticket-detail/api";
import { CommentCompose } from "./compose";
import { CommentList } from "./list";
import { useComments } from "./state";
import "./comments.css";
export default function CommentsPanel(props: { ticket: TicketDetail }) {
  const m = useComments(props);
  return (
    <section class="detail-panel detail-comments">
      <h2>Comments ({m.list.data?.meta?.total ?? props.ticket.commentCount})</h2>
      <CommentList model={m} />
      <Show when={(m.list.data?.meta?.total ?? 0) > 20}>
        <Pagination
          page={m.page()}
          total={m.list.data?.meta?.total ?? 0}
          size={20}
          onPage={m.setPage}
        />
      </Show>
      <Notice
        text={m.validation() || (m.mutation.isError ? message(m.mutation.error) : "")}
        error
      />
      <CommentCompose model={m} />
    </section>
  );
}
