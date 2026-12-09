import * as Popover from "@kobalte/core/popover";
import { Show } from "solid-js";
import { Icon } from "../../components/icon";
import { Notice } from "../../components/ui";
import { NotificationList } from "./list";
import { type NotificationsModel, useNotifications } from "./state";
import "./notifications.css";

function NotificationTrigger(props: { model: NotificationsModel }) {
  return (
    <Popover.Trigger class="notification-trigger" aria-label="Notification">
      <svg
        width="28"
        height="28"
        viewBox="0 0 24 24"
        fill="none"
        stroke="currentColor"
        stroke-width="1.3"
        aria-hidden="true"
      >
        <path d="M18 8a6 6 0 0 0-12 0c0 7-3 7-3 9h18c0-2-3-2-3-9M10 21h4" />
      </svg>
      <Show when={(props.model.count.data ?? 0) > 0}>
        <span class="notification-count">{props.model.count.data}</span>
      </Show>
    </Popover.Trigger>
  );
}
export default function Notifications() {
  const m = useNotifications();
  return (
    <Popover.Root open={m.open()} gutter={24} onOpenChange={(value) => void m.opened(value)}>
      <NotificationTrigger model={m} />
      <Popover.Portal>
        <Popover.Content class="notification-panel">
          <header>
            <Popover.Title>Notifikasi</Popover.Title>
            <Popover.CloseButton class="icon-button" aria-label="Close notifications">
              <Icon name="close" />
            </Popover.CloseButton>
          </header>
          <Notice text={m.error()} error />
          <NotificationList model={m} />
        </Popover.Content>
      </Popover.Portal>
    </Popover.Root>
  );
}
