import { A } from "@solidjs/router";
import { Show } from "solid-js";
import type { Notification } from "./api";
import { notificationTime } from "./time";
export function NotificationItem(props: {
  item: Notification;
  onSelect: (event: MouseEvent) => void;
}) {
  const success = () =>
    props.item.type === "ticket_assigned" ||
    props.item.type === "ticket_done" ||
    props.item.type === "ticket_fixed";
  return (
    <li>
      <span class="notification-symbol" classList={{ success: success() }} aria-hidden="true">
        <svg
          width="28"
          height="28"
          viewBox="0 0 24 24"
          stroke="currentColor"
          fill="none"
          stroke-width="2"
          stroke-linecap="round"
          stroke-linejoin="round"
          aria-hidden="true"
        >
          <Show
            when={success()}
            fallback={
              <>
                <path d="M12 6v8" />
                <circle cx="12" cy="18" r="1" fill="currentColor" stroke="none" />
              </>
            }
          >
            <path d="m6 12 4 4 8-9" />
          </Show>
        </svg>
      </span>
      <div>
        <Show when={props.item.ticketId} fallback={<strong>{props.item.title}</strong>}>
          <A href={"/tickets/" + props.item.ticketId} onClick={props.onSelect}>
            {props.item.title}
          </A>
        </Show>
        <Show when={props.item.body}>
          <p>{props.item.body}</p>
        </Show>
        <time dateTime={props.item.createdAt}>{notificationTime(props.item.createdAt)}</time>
      </div>
    </li>
  );
}
