import type { Component } from "solid-js";
import { For } from "solid-js";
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
export { default as CommentsPanel } from "../ticket-comments/panel";
