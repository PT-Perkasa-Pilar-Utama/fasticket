import type { Component } from "solid-js";
import { For, Show } from "solid-js";
import type { TicketDetail } from "./api";
export interface TicketPanelProps {
  ticket: TicketDetail;
  onChanged: () => void;
  embedded?: boolean;
}
const panels = Object.values(
  import.meta.glob<{ default: Component<TicketPanelProps> }>("../*/ticket-panel.tsx", {
    eager: true,
  }),
).map((module) => module.default);
export function TicketPanels(props: TicketPanelProps) {
  return (
    <For each={panels}>
      {(Panel) => <Panel ticket={props.ticket} onChanged={props.onChanged} embedded />}
    </For>
  );
}
export function CommentsPanel(props: { ticket: TicketDetail }) {
  return (
    <section class="detail-panel detail-comments">
      <h2>Comments ({props.ticket.commentCount})</h2>
      <div class="detail-comment-list">
        <Show when={props.ticket.commentCount === 0} fallback={<p>Komentar belum tersedia.</p>}>
          <p>Belum ada komentar.</p>
        </Show>
      </div>
      <div class="detail-comment-compose">
        <label class="sr-only" for="ticket-comment">
          Comment
        </label>
        <input id="ticket-comment" placeholder="Write a comment..." disabled />
        <button type="button" class="icon-button" aria-label="Submit" disabled>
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
      </div>
    </section>
  );
}
