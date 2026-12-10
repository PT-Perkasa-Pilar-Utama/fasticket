import { createQuery } from "@tanstack/solid-query";
import { Show } from "solid-js";
import { Icon } from "../../components/icon";
import { getSession } from "../../lib/session";
import CommentsPanel from "../ticket-comments/panel";
import type { TicketDetail } from "./api";
import { Attachments } from "./attachments";
import { Information } from "./information";
import { TicketPanels } from "./panels";

function RoleActions(props: { ticket: TicketDetail }) {
  const actor = createQuery(() => ({ queryKey: ["session"], queryFn: getSession }));
  const creator = () => actor.data?.id === props.ticket.createdBy.id;
  const handler = () =>
    actor.data?.role.name === "Admin" ||
    (actor.data?.role.name === "Head of Division" &&
      actor.data.division.id === props.ticket.destinationDivision.id) ||
    (actor.data?.role.name === "Agent" && actor.data.id === props.ticket.assignee?.id);
  return (
    <div class="detail-role-actions">
      <Show when={creator()}>
        <button type="button" class="primary" disabled>
          Done
        </button>
      </Show>
      <Show when={handler()}>
        <button type="button" class="secondary" disabled>
          Pending
        </button>
        <button type="button" class="secondary" disabled>
          Lanjutkan
        </button>
        <button type="button" class="primary" disabled>
          Fixed
        </button>
      </Show>
    </div>
  );
}
function DetailHeading(props: { ticket: TicketDetail; onCopy: () => void }) {
  return (
    <header class="detail-panel detail-heading">
      <div>
        <h1>{props.ticket.title}</h1>
        <div class="detail-code">
          {props.ticket.code}
          <button
            type="button"
            class="icon-button"
            aria-label="Copy Ticket Code"
            onClick={props.onCopy}
          >
            <Icon name="copy" size={16} />
          </button>
        </div>
      </div>
      <div class="detail-heading-actions">
        <span class="detail-status" data-status={props.ticket.status}>
          {props.ticket.status}
        </span>
        <RoleActions ticket={props.ticket} />
      </div>
    </header>
  );
}
export function DetailContent(props: {
  ticket: TicketDetail;
  onCopy: () => void;
  onChanged: () => void;
}) {
  return (
    <>
      <DetailHeading ticket={props.ticket} onCopy={props.onCopy} />
      <div class="detail-columns">
        <div class="detail-stack">
          <Information ticket={props.ticket} />
          <Attachments ticket={props.ticket} />
          <TicketPanels ticket={props.ticket} onChanged={props.onChanged} />
        </div>
        <CommentsPanel ticket={props.ticket} />
      </div>
    </>
  );
}
