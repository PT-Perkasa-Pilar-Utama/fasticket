import { createQuery } from "@tanstack/solid-query";
import { For, Show } from "solid-js";
import { Notice } from "../../components/ui";
import { getTicketOptions, type TicketOptionKind, ticketOptionsError } from "./options-api";

export function createTicketOptions(kind: TicketOptionKind) {
  return createQuery(() => ({
    queryKey: ["ticket-options", kind],
    queryFn: () => getTicketOptions(kind),
    retry: false,
  }));
}

export function TicketOptionsNotice(props: {
  queries: {
    kind: TicketOptionKind;
    query: { isError: boolean; error: unknown; refetch: () => unknown };
  }[];
}) {
  const failed = () => props.queries.filter((item) => item.query.isError);
  return (
    <Show when={failed().length > 0}>
      <For each={failed()}>
        {(item) => <Notice text={ticketOptionsError(item.query.error, item.kind)} error />}
      </For>
      <button
        type="button"
        class="secondary"
        onClick={() => {
          for (const item of failed()) void item.query.refetch();
        }}
      >
        Coba lagi
      </button>
    </Show>
  );
}
